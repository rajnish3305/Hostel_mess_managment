import mongoose from 'mongoose';
import { MealAttendance, Mess, StudentProfile } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAuditEvent } from '../utils/audit.js';
import { ROLES } from '../utils/constants.js';
import { getTodayDateString } from '../utils/dates.js';

export const getMyMeals = asyncHandler(async (req, res) => {
  const { fromDate, toDate, mealType } = req.query;
  const student = await StudentProfile.findOne({ userId: req.user._id });
  if (!student) {
    throw new ApiError(404, 'Student profile not found');
  }

  const filter = { studentId: student._id };
  if (fromDate || toDate) {
    filter.serviceDate = {};
    if (fromDate) filter.serviceDate.$gte = fromDate;
    if (toDate) filter.serviceDate.$lte = toDate;
  }
  if (mealType) filter.mealType = mealType;

  const records = await MealAttendance.find(filter)
    .populate('messId', 'name code')
    .sort({ serviceDate: -1, mealType: 1 });

  const totals = { present: 0, absent: 0, opted_out: 0 };
  for (const r of records) {
    if (totals[r.status] !== undefined) totals[r.status] += 1;
  }

  res.status(200).json({
    success: true,
    count: records.length,
    data: { records, totals },
  });
});

export const studentMealOptOut = asyncHandler(async (req, res) => {
  const { serviceDate, mealType, action, notes } = req.body;
  const today = getTodayDateString();

  if (serviceDate < today) {
    throw new ApiError(400, 'Cannot opt out or modify meal preferences for past dates');
  }

  const student = await StudentProfile.findOne({ userId: req.user._id });
  if (!student) {
    throw new ApiError(404, 'Student profile not found');
  }
  if (student.status !== 'active') {
    throw new ApiError(403, 'Only active students can update meal preferences');
  }

  const existing = await MealAttendance.findOne({
    messId: student.messId,
    studentId: student._id,
    serviceDate,
    mealType,
  });

  if (existing && existing.source === 'staff' && existing.status === 'present') {
    throw new ApiError(
      409,
      'Attendance for this meal has already been marked present by mess staff'
    );
  }

  if (action === 'opt_out') {
    const record = await MealAttendance.findOneAndUpdate(
      {
        messId: student.messId,
        studentId: student._id,
        serviceDate,
        mealType,
      },
      {
        $set: {
          hostelId: student.hostelId,
          messId: student.messId,
          studentId: student._id,
          userId: req.user._id,
          serviceDate,
          mealType,
          status: 'opted_out',
          source: 'student_self_service',
          notes,
          recordedBy: req.user._id,
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    await logAuditEvent({
      req,
      action: 'MEAL_OPTED_OUT',
      entityType: 'MealAttendance',
      entityId: record._id,
      hostelId: student.hostelId,
      messId: student.messId,
      summary: `Student ${student.rollNumber} opted out of ${mealType} on ${serviceDate}`,
    });

    return res.status(200).json({
      success: true,
      message: 'Meal opt-out recorded successfully',
      data: record,
    });
  }

  // action === 'opt_in': cancel a self-service opt-out
  if (existing && existing.source === 'student_self_service' && existing.status === 'opted_out') {
    await MealAttendance.findByIdAndDelete(existing._id);
    await logAuditEvent({
      req,
      action: 'MEAL_OPTED_IN',
      entityType: 'MealAttendance',
      entityId: existing._id,
      hostelId: student.hostelId,
      messId: student.messId,
      summary: `Student ${student.rollNumber} cancelled opt-out for ${mealType} on ${serviceDate}`,
    });
  }

  return res.status(200).json({
    success: true,
    message: 'Meal opt-out removed successfully',
    data: null,
  });
});

export const recordBulkAttendance = asyncHandler(async (req, res) => {
  const { messId, serviceDate, mealType, entries } = req.body;

  const mess = await Mess.findById(messId);
  if (!mess) {
    throw new ApiError(404, 'Mess not found');
  }
  if (!mess.isActive) {
    throw new ApiError(400, `Mess "${mess.name}" is currently inactive`);
  }

  const seenIds = new Set();
  for (const entry of entries) {
    if (seenIds.has(entry.studentId)) {
      throw new ApiError(
        400,
        `Duplicate studentId in attendance payload: ${entry.studentId}`
      );
    }
    seenIds.add(entry.studentId);
  }

  const studentIds = [...seenIds];
  const students = await StudentProfile.find({
    _id: { $in: studentIds },
  })
    .select('_id userId hostelId messId rollNumber')
    .lean();

  if (students.length !== studentIds.length) {
    throw new ApiError(404, 'One or more student profiles were not found');
  }

  const studentMap = new Map();
  for (const s of students) {
    if (
      String(s.messId) !== String(mess._id) ||
      String(s.hostelId) !== String(mess.hostelId)
    ) {
      throw new ApiError(
        400,
        `Student ${s.rollNumber} does not belong to mess "${mess.name}"`
      );
    }
    studentMap.set(String(s._id), s);
  }

  const ops = entries.map((entry) => {
    const s = studentMap.get(entry.studentId);
    return {
      updateOne: {
        filter: {
          messId: mess._id,
          studentId: s._id,
          serviceDate,
          mealType,
        },
        update: {
          $set: {
            hostelId: mess.hostelId,
            messId: mess._id,
            studentId: s._id,
            userId: s.userId,
            serviceDate,
            mealType,
            status: entry.status,
            source: 'staff',
            notes: entry.notes || '',
            recordedBy: req.user._id,
          },
        },
        upsert: true,
      },
    };
  });

  const result = await MealAttendance.bulkWrite(ops, { ordered: false });

  await logAuditEvent({
    req,
    action: 'MEAL_ATTENDANCE_RECORDED',
    entityType: 'MealAttendance',
    hostelId: mess.hostelId,
    messId: mess._id,
    summary: `Recorded ${entries.length} ${mealType} attendance entry/entries for ${mess.code} on ${serviceDate}`,
    metadata: {
      serviceDate,
      mealType,
      totalEntries: entries.length,
      inserted: result.upsertedCount,
      modified: result.modifiedCount,
    },
  });

  res.status(200).json({
    success: true,
    message: 'Attendance recorded successfully',
    data: {
      serviceDate,
      mealType,
      messId: mess._id,
      totalProcessed: entries.length,
      insertedCount: result.upsertedCount,
      modifiedCount: result.modifiedCount,
    },
  });
});

export const listAttendance = asyncHandler(async (req, res) => {
  const {
    hostelId,
    messId,
    serviceDate,
    fromDate,
    toDate,
    mealType,
    status,
    studentId,
    page,
    limit,
  } = req.query;

  const filter = {};
  if (req.user.role === ROLES.CENTRAL_ADMIN) {
    if (hostelId) filter.hostelId = hostelId;
    if (messId) filter.messId = messId;
  } else if (req.user.role === ROLES.HOSTEL_ADMIN) {
    filter.hostelId = req.user.hostelId;
    if (messId) filter.messId = messId;
  } else {
    filter.hostelId = req.user.hostelId;
    filter.messId = req.user.messId;
  }

  if (serviceDate) {
    filter.serviceDate = serviceDate;
  } else if (fromDate || toDate) {
    filter.serviceDate = {};
    if (fromDate) filter.serviceDate.$gte = fromDate;
    if (toDate) filter.serviceDate.$lte = toDate;
  }

  if (mealType) filter.mealType = mealType;
  if (status) filter.status = status;
  if (studentId) filter.studentId = studentId;

  const skip = (page - 1) * limit;
  const [records, total] = await Promise.all([
    MealAttendance.find(filter)
      .populate('studentId', 'rollNumber roomNumber dietaryPreference')
      .populate('userId', 'fullName email')
      .populate('messId', 'name code')
      .populate('recordedBy', 'fullName role')
      .sort({ serviceDate: -1, mealType: 1 })
      .skip(skip)
      .limit(limit),
    MealAttendance.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: records,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

export const getMealSummary = asyncHandler(async (req, res) => {
  const { fromDate, toDate } = req.query;
  const match = {
    serviceDate: { $gte: fromDate, $lte: toDate },
  };

  if (req.user.role === ROLES.CENTRAL_ADMIN) {
    if (req.hostelScope) match.hostelId = new mongoose.Types.ObjectId(req.hostelScope);
    if (req.messScope) match.messId = new mongoose.Types.ObjectId(req.messScope);
  } else if (req.user.role === ROLES.HOSTEL_ADMIN) {
    match.hostelId = new mongoose.Types.ObjectId(req.user.hostelId);
    if (req.messScope) match.messId = new mongoose.Types.ObjectId(req.messScope);
  } else {
    match.hostelId = new mongoose.Types.ObjectId(req.user.hostelId);
    match.messId = new mongoose.Types.ObjectId(req.user.messId);
  }

  const [byDateAndMeal, totalsAgg] = await Promise.all([
    MealAttendance.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            hostelId: '$hostelId',
            messId: '$messId',
            serviceDate: '$serviceDate',
            mealType: '$mealType',
            status: '$status',
          },
          count: { $sum: 1 },
        },
      },
      {
        $group: {
          _id: {
            hostelId: '$_id.hostelId',
            messId: '$_id.messId',
            serviceDate: '$_id.serviceDate',
            mealType: '$_id.mealType',
          },
          present: {
            $sum: { $cond: [{ $eq: ['$_id.status', 'present'] }, '$count', 0] },
          },
          absent: {
            $sum: { $cond: [{ $eq: ['$_id.status', 'absent'] }, '$count', 0] },
          },
          opted_out: {
            $sum: { $cond: [{ $eq: ['$_id.status', 'opted_out'] }, '$count', 0] },
          },
          total: { $sum: '$count' },
        },
      },
      {
        $lookup: {
          from: 'messes',
          localField: '_id.messId',
          foreignField: '_id',
          as: 'mess',
        },
      },
      { $unwind: '$mess' },
      {
        $project: {
          _id: 0,
          hostelId: '$_id.hostelId',
          messId: '$_id.messId',
          messCode: '$mess.code',
          messName: '$mess.name',
          serviceDate: '$_id.serviceDate',
          mealType: '$_id.mealType',
          present: 1,
          absent: 1,
          opted_out: 1,
          total: 1,
        },
      },
      { $sort: { serviceDate: 1, messCode: 1, mealType: 1 } },
    ]),
    MealAttendance.aggregate([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const totals = { present: 0, absent: 0, opted_out: 0, total: 0 };
  for (const row of totalsAgg) {
    if (totals[row._id] !== undefined) {
      totals[row._id] = row.count;
      totals.total += row.count;
    }
  }

  res.status(200).json({
    success: true,
    data: {
      fromDate,
      toDate,
      totals,
      breakdown: byDateAndMeal,
    },
  });
});
