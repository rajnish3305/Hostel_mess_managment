import { Hostel, Mess, StudentProfile, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAuditEvent } from '../utils/audit.js';
import { ROLES } from '../utils/constants.js';

export const listHostels = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role !== ROLES.CENTRAL_ADMIN) {
    filter._id = req.user.hostelId;
  }

  const hostels = await Hostel.find(filter)
    .populate('mess')
    .sort({ code: 1 });

  const hostelIds = hostels.map((h) => h._id);
  const activeStudentCounts = await StudentProfile.aggregate([
    { $match: { hostelId: { $in: hostelIds }, status: 'active' } },
    { $group: { _id: '$hostelId', count: { $sum: 1 } } },
  ]);
  const staffCounts = await User.aggregate([
    {
      $match: {
        hostelId: { $in: hostelIds },
        role: { $in: [ROLES.HOSTEL_ADMIN, ROLES.MESS_MANAGER] },
        isActive: true,
      },
    },
    { $group: { _id: '$hostelId', count: { $sum: 1 } } },
  ]);

  const studentMap = new Map(activeStudentCounts.map((x) => [String(x._id), x.count]));
  const staffMap = new Map(staffCounts.map((x) => [String(x._id), x.count]));

  const data = hostels.map((hostel) => ({
    ...hostel.toJSON(),
    stats: {
      activeStudents: studentMap.get(String(hostel._id)) || 0,
      activeStaff: staffMap.get(String(hostel._id)) || 0,
    },
  }));

  res.status(200).json({
    success: true,
    count: data.length,
    data,
  });
});

export const getHostelById = asyncHandler(async (req, res) => {
  const hostel = await Hostel.findById(req.params.hostelId).populate('mess');
  if (!hostel) {
    throw new ApiError(404, 'Hostel not found');
  }

  const [activeStudents, activeStaff] = await Promise.all([
    StudentProfile.countDocuments({ hostelId: hostel._id, status: 'active' }),
    User.countDocuments({
      hostelId: hostel._id,
      role: { $in: [ROLES.HOSTEL_ADMIN, ROLES.MESS_MANAGER] },
      isActive: true,
    }),
  ]);

  res.status(200).json({
    success: true,
    data: {
      ...hostel.toJSON(),
      stats: { activeStudents, activeStaff },
    },
  });
});

/**
 * Creates a new hostel together with its linked mess (supports scaling beyond 4 hostels).
 * Rolls back the hostel if mess creation fails on standalone MongoDB instances.
 */
export const createHostel = asyncHandler(async (req, res) => {
  const { mess: messPayload, ...hostelPayload } = req.body;

  const existingHostel = await Hostel.findOne({
    $or: [{ code: hostelPayload.code }, { name: hostelPayload.name }],
  });
  if (existingHostel) {
    throw new ApiError(409, 'A hostel with this name or code already exists');
  }

  const existingMess = await Mess.findOne({
    $or: [{ code: messPayload.code }, { name: messPayload.name }],
  });
  if (existingMess) {
    throw new ApiError(409, 'A mess with this name or code already exists');
  }

  const hostel = await Hostel.create(hostelPayload);
  let mess;
  try {
    mess = await Mess.create({
      ...messPayload,
      hostelId: hostel._id,
    });
  } catch (err) {
    await Hostel.findByIdAndDelete(hostel._id);
    throw err;
  }

  await logAuditEvent({
    req,
    action: 'HOSTEL_CREATED',
    entityType: 'Hostel',
    entityId: hostel._id,
    hostelId: hostel._id,
    messId: mess._id,
    summary: `Created hostel ${hostel.name} (${hostel.code}) with mess ${mess.name} (${mess.code})`,
  });

  res.status(201).json({
    success: true,
    message: 'Hostel and mess created successfully',
    data: {
      ...hostel.toJSON(),
      mess: mess.toJSON(),
    },
  });
});

export const updateHostel = asyncHandler(async (req, res) => {
  const hostel = await Hostel.findById(req.params.hostelId);
  if (!hostel) {
    throw new ApiError(404, 'Hostel not found');
  }

  const updates = req.body;
  if (updates.isActive === false && hostel.isActive) {
    const activeStudents = await StudentProfile.countDocuments({
      hostelId: hostel._id,
      status: 'active',
    });
    if (activeStudents > 0) {
      throw new ApiError(
        409,
        `Cannot deactivate hostel while ${activeStudents} active student(s) are assigned. Transfer or deactivate them first.`
      );
    }
  }

  Object.assign(hostel, updates);
  await hostel.save();

  await logAuditEvent({
    req,
    action: 'HOSTEL_UPDATED',
    entityType: 'Hostel',
    entityId: hostel._id,
    hostelId: hostel._id,
    summary: `Updated hostel ${hostel.name} (${hostel.code})`,
    metadata: { updatedFields: Object.keys(updates) },
  });

  res.status(200).json({
    success: true,
    message: 'Hostel updated successfully',
    data: hostel,
  });
});
