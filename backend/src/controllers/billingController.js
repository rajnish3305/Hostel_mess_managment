import mongoose from 'mongoose';
import {
  Bill,
  Hostel,
  MealAttendance,
  Mess,
  StudentProfile,
} from '../models/index.js';
import { computeAnnualPlanSummary } from '../utils/annualPlan.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAuditEvent } from '../utils/audit.js';
import { ROLES } from '../utils/constants.js';
import { getTodayDateString } from '../utils/dates.js';
import { generateBillNumber } from '../utils/docNumbers.js';
import { postLedgerEntryAndSyncBalance } from '../utils/ledgerService.js';

export const generateMonthlyBills = asyncHandler(async (req, res) => {
  const { messId, billingMonth, billingMode, dueDate, overrideRatePaise } = req.body;

  const mess = await Mess.findById(messId);
  if (!mess) throw new ApiError(404, 'Mess not found');
  const hostel = await Hostel.findById(mess.hostelId).select('name code');
  if (!hostel) throw new ApiError(404, 'Linked hostel not found');

  const ratePaise =
    overrideRatePaise ??
    (billingMode === 'annual_plan'
      ? mess.defaultAnnualFeePaise || mess.defaultDailyMealRatePaise * (mess.annualDays || 200)
      : billingMode === 'monthly_fixed'
      ? mess.defaultMonthlyFeePaise
      : mess.defaultDailyMealRatePaise);

  if (ratePaise <= 0) {
    throw new ApiError(
      400,
      `Configured ${billingMode} rate for ${mess.name} is zero. Provide overrideRatePaise or update mess fees.`
    );
  }

  const activeStudents = await StudentProfile.find({
    messId: mess._id,
    status: 'active',
  })
    .select('_id userId rollNumber hostelId messId')
    .lean();

  let mealCountMap = new Map();
  if (billingMode === 'meal_based') {
    const agg = await MealAttendance.aggregate([
      {
        $match: {
          messId: new mongoose.Types.ObjectId(mess._id),
          serviceDate: {
            $gte: `${billingMonth}-01`,
            $lte: `${billingMonth}-31`,
          },
          status: 'present',
        },
      },
      { $group: { _id: '$studentId', count: { $sum: 1 } } },
    ]);
    mealCountMap = new Map(agg.map((row) => [String(row._id), row.count]));
  }

  const entryDate = getTodayDateString();
  const created = [];
  const skipped = [];

  for (const student of activeStudents) {
    const existing = await Bill.findOne({
      studentId: student._id,
      billingMonth,
      billingMode,
      status: { $ne: 'voided' },
    }).select('_id');

    if (existing) {
      skipped.push({ studentId: student._id, rollNumber: student.rollNumber, reason: 'already_billed' });
      continue;
    }

    const mealCount =
      billingMode === 'meal_based'
        ? mealCountMap.get(String(student._id)) || 0
        : billingMode === 'annual_plan'
        ? mess.annualDays || 200
        : 0;
    const baseAmountPaise =
      billingMode === 'annual_plan' || billingMode === 'monthly_fixed'
        ? ratePaise
        : mealCount * ratePaise;

    if (baseAmountPaise <= 0) {
      skipped.push({ studentId: student._id, rollNumber: student.rollNumber, reason: 'zero_meals' });
      continue;
    }

    const billNumber = generateBillNumber(hostel.code, billingMonth, student.rollNumber);
    const description =
      billingMode === 'annual_plan'
        ? `${mess.name} annual mess plan (${mealCount} days @ ₹${(mess.defaultDailyMealRatePaise / 100).toFixed(2)}/day)`
        : billingMode === 'monthly_fixed'
        ? `${mess.name} monthly mess fee (${billingMonth})`
        : `${mess.name} meal-based bill (${billingMonth}, ${mealCount} meals)`;

    const bill = await Bill.create({
      billNumber,
      hostelId: hostel._id,
      messId: mess._id,
      studentId: student._id,
      userId: student.userId,
      billingMonth,
      billingMode,
      description,
      mealCount,
      rateAppliedPaise: ratePaise,
      baseAmountPaise,
      discountPaise: 0,
      lateFeePaise: 0,
      totalAmountPaise: baseAmountPaise,
      paidAmountPaise: 0,
      dueDate,
      status: 'unpaid',
      createdBy: req.user._id,
    });

    await postLedgerEntryAndSyncBalance({
      hostelId: hostel._id,
      messId: mess._id,
      studentId: student._id,
      userId: student.userId,
      entryType: 'bill_charge',
      direction: 'debit',
      amountPaise: bill.totalAmountPaise,
      referenceType: 'Bill',
      referenceId: bill._id,
      entryDate,
      description: `${bill.billNumber}: ${description}`,
      recordedBy: req.user._id,
    });

    created.push(bill);
  }

  await logAuditEvent({
    req,
    action: 'MONTHLY_BILLS_GENERATED',
    entityType: 'Bill',
    hostelId: hostel._id,
    messId: mess._id,
    summary: `Generated ${created.length} ${billingMode} bill(s) for ${mess.code} (${billingMonth})`,
    metadata: { billingMonth, billingMode, createdCount: created.length, skippedCount: skipped.length },
  });

  res.status(201).json({
    success: true,
    message: `Generated ${created.length} bill(s); skipped ${skipped.length}`,
    data: { createdCount: created.length, skippedCount: skipped.length, created, skipped },
  });
});

export const createBill = asyncHandler(async (req, res) => {
  const {
    studentId,
    billingMonth,
    billingMode,
    description,
    baseAmountPaise,
    discountPaise,
    lateFeePaise,
    dueDate,
  } = req.body;

  const student = await StudentProfile.findById(studentId);
  if (!student) throw new ApiError(404, 'Student not found');

  if (
    req.user.role === ROLES.HOSTEL_ADMIN &&
    String(student.hostelId) !== String(req.user.hostelId)
  ) {
    throw new ApiError(403, 'Access denied: student belongs to another hostel');
  }

  const hostel = await Hostel.findById(student.hostelId).select('code');
  const totalAmountPaise = baseAmountPaise - discountPaise + lateFeePaise;
  const billNumber = generateBillNumber(hostel.code, billingMonth, student.rollNumber);

  const bill = await Bill.create({
    billNumber,
    hostelId: student.hostelId,
    messId: student.messId,
    studentId: student._id,
    userId: student.userId,
    billingMonth,
    billingMode,
    description,
    baseAmountPaise,
    discountPaise,
    lateFeePaise,
    totalAmountPaise,
    paidAmountPaise: 0,
    dueDate,
    status: 'unpaid',
    createdBy: req.user._id,
  });

  await postLedgerEntryAndSyncBalance({
    hostelId: student.hostelId,
    messId: student.messId,
    studentId: student._id,
    userId: student.userId,
    entryType: 'bill_charge',
    direction: 'debit',
    amountPaise: totalAmountPaise,
    referenceType: 'Bill',
    referenceId: bill._id,
    entryDate: getTodayDateString(),
    description: `${bill.billNumber}: ${description}`,
    recordedBy: req.user._id,
  });

  await logAuditEvent({
    req,
    action: 'BILL_CREATED',
    entityType: 'Bill',
    entityId: bill._id,
    hostelId: student.hostelId,
    messId: student.messId,
    summary: `Created bill ${bill.billNumber} (${totalAmountPaise} paise) for ${student.rollNumber}`,
  });

  res.status(201).json({
    success: true,
    message: 'Bill created successfully',
    data: bill,
  });
});

export const getMyBills = asyncHandler(async (req, res) => {
  const student = await StudentProfile.findOne({ userId: req.user._id });
  if (!student) throw new ApiError(404, 'Student profile not found');

  const [bills, annualPlanSummary] = await Promise.all([
    Bill.find({ studentId: student._id })
      .populate('messId', 'name code defaultDailyMealRatePaise annualDays defaultAnnualFeePaise')
      .sort({ billingMonth: -1, createdAt: -1 }),
    computeAnnualPlanSummary(student),
  ]);

  res.status(200).json({
    success: true,
    count: bills.length,
    data: {
      currentBalancePaise: student.currentBalancePaise,
      annualPlanSummary,
      bills,
    },
  });
});

export const listBills = asyncHandler(async (req, res) => {
  const { studentId, billingMonth, status, page, limit } = req.query;
  const filter = {};

  if (req.user.role === ROLES.CENTRAL_ADMIN) {
    if (req.hostelScope) filter.hostelId = req.hostelScope;
    if (req.messScope) filter.messId = req.messScope;
  } else {
    filter.hostelId = req.user.hostelId;
    if (req.messScope) filter.messId = req.messScope;
  }

  if (studentId) filter.studentId = studentId;
  if (billingMonth) filter.billingMonth = billingMonth;
  if (status) filter.status = status;

  const skip = (page - 1) * limit;
  const [bills, total] = await Promise.all([
    Bill.find(filter)
      .populate('studentId', 'rollNumber roomNumber currentBalancePaise')
      .populate('userId', 'fullName email')
      .populate('messId', 'name code')
      .sort({ billingMonth: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Bill.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: bills,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  });
});

export const voidBill = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const bill = await Bill.findById(req.params.billId);
  if (!bill) throw new ApiError(404, 'Bill not found');

  if (
    req.user.role === ROLES.HOSTEL_ADMIN &&
    String(bill.hostelId) !== String(req.user.hostelId)
  ) {
    throw new ApiError(403, 'Access denied: bill belongs to another hostel');
  }

  if (bill.status === 'voided') {
    throw new ApiError(409, 'Bill is already voided');
  }
  if (bill.paidAmountPaise > 0) {
    throw new ApiError(
      409,
      'Cannot void a bill with allocated payments. Reverse linked payments first.'
    );
  }

  bill.status = 'voided';
  bill.voidReason = reason;
  bill.voidedBy = req.user._id;
  bill.voidedAt = new Date();
  await bill.save();

  await postLedgerEntryAndSyncBalance({
    hostelId: bill.hostelId,
    messId: bill.messId,
    studentId: bill.studentId,
    userId: bill.userId,
    entryType: 'bill_void',
    direction: 'credit',
    amountPaise: bill.totalAmountPaise,
    referenceType: 'Bill',
    referenceId: bill._id,
    entryDate: getTodayDateString(),
    description: `Voided ${bill.billNumber}: ${reason}`,
    recordedBy: req.user._id,
  });

  await logAuditEvent({
    req,
    action: 'BILL_VOIDED',
    entityType: 'Bill',
    entityId: bill._id,
    hostelId: bill.hostelId,
    messId: bill.messId,
    summary: `Voided bill ${bill.billNumber} (${bill.totalAmountPaise} paise)`,
    metadata: { reason, amountPaise: bill.totalAmountPaise },
  });

  res.status(200).json({
    success: true,
    message: 'Bill voided successfully',
    data: bill,
  });
});
