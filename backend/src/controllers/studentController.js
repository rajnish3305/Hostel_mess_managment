import { Hostel, Mess, StudentProfile, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAuditEvent } from '../utils/audit.js';
import { ROLES } from '../utils/constants.js';
import { escapeRegex } from '../utils/regex.js';
import { verifyHostelAndMessPair } from '../utils/scopeChecks.js';

const populateStudentQuery = (query) =>
  query
    .populate('userId', 'fullName email phone role isActive lastLoginAt')
    .populate('hostelId', 'name code type currency')
    .populate('messId', 'name code defaultMonthlyFeePaise defaultDailyMealRatePaise');

const assertCanViewStudent = (req, profile) => {
  if (req.user.role === ROLES.CENTRAL_ADMIN) return;

  if (req.user.role === ROLES.HOSTEL_ADMIN) {
    if (String(profile.hostelId) !== String(req.user.hostelId)) {
      throw new ApiError(403, 'Access denied: student belongs to another hostel');
    }
    return;
  }

  if (req.user.role === ROLES.MESS_MANAGER) {
    if (String(profile.messId) !== String(req.user.messId)) {
      throw new ApiError(403, 'Access denied: student belongs to another mess');
    }
    return;
  }

  if (String(profile.userId) !== String(req.user._id)) {
    throw new ApiError(403, 'Access denied: you can only view your own profile');
  }
};

export const getMyStudentProfile = asyncHandler(async (req, res) => {
  const profile = await populateStudentQuery(
    StudentProfile.findOne({ userId: req.user._id })
  );
  if (!profile) {
    throw new ApiError(404, 'Student profile not found');
  }

  res.status(200).json({
    success: true,
    data: profile,
  });
});

export const listStudents = asyncHandler(async (req, res) => {
  const {
    hostelId,
    messId,
    status,
    dietaryPreference,
    search,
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
  } else if (req.user.role === ROLES.MESS_MANAGER) {
    filter.hostelId = req.user.hostelId;
    filter.messId = req.user.messId;
  }

  if (status) filter.status = status;
  if (dietaryPreference) filter.dietaryPreference = dietaryPreference;

  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    const matchedUsers = await User.find({
      role: ROLES.STUDENT,
      ...(filter.hostelId ? { hostelId: filter.hostelId } : {}),
      ...(filter.messId ? { messId: filter.messId } : {}),
      $or: [{ fullName: pattern }, { email: pattern }, { phone: pattern }],
    })
      .select('_id')
      .lean();

    const matchedUserIds = matchedUsers.map((u) => u._id);
    filter.$or = [
      { rollNumber: pattern },
      { roomNumber: pattern },
      { department: pattern },
      ...(matchedUserIds.length ? [{ userId: { $in: matchedUserIds } }] : []),
    ];
  }

  const skip = (page - 1) * limit;
  const [students, total] = await Promise.all([
    populateStudentQuery(
      StudentProfile.find(filter).sort({ rollNumber: 1 }).skip(skip).limit(limit)
    ),
    StudentProfile.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: students,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

export const getStudentById = asyncHandler(async (req, res) => {
  const rawProfile = await StudentProfile.findById(req.params.studentId);
  if (!rawProfile) {
    throw new ApiError(404, 'Student not found');
  }

  assertCanViewStudent(req, rawProfile);

  const profile = await populateStudentQuery(
    StudentProfile.findById(rawProfile._id)
  );

  res.status(200).json({
    success: true,
    data: profile,
  });
});

/**
 * Onboards a new student by creating a linked User account and StudentProfile.
 * Cleans up the User record if StudentProfile creation fails (works without replica sets).
 */
export const createStudent = asyncHandler(async (req, res) => {
  const {
    fullName,
    email,
    password,
    phone,
    rollNumber,
    hostelId,
    messId,
    roomNumber,
    department,
    yearOfStudy,
    guardianName,
    guardianPhone,
    dietaryPreference,
    admissionDate,
  } = req.body;

  if (
    req.user.role === ROLES.HOSTEL_ADMIN &&
    String(hostelId) !== String(req.user.hostelId)
  ) {
    throw new ApiError(
      403,
      'Access denied: you can only enroll students in your own hostel'
    );
  }

  const { hostel, mess } = await verifyHostelAndMessPair(hostelId, messId);

  const [existingUser, existingRoll] = await Promise.all([
    User.findOne({ email }),
    StudentProfile.findOne({ rollNumber }),
  ]);
  if (existingUser) {
    throw new ApiError(409, 'A user with this email already exists');
  }
  if (existingRoll) {
    throw new ApiError(409, `Roll number "${rollNumber}" is already registered`);
  }

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    fullName,
    email,
    passwordHash,
    role: ROLES.STUDENT,
    phone,
    hostelId: hostel._id,
    messId: mess._id,
  });

  let profile;
  try {
    profile = await StudentProfile.create({
      userId: user._id,
      rollNumber,
      hostelId: hostel._id,
      messId: mess._id,
      roomNumber,
      department,
      yearOfStudy,
      guardianName,
      guardianPhone,
      dietaryPreference,
      ...(admissionDate ? { admissionDate } : {}),
    });
  } catch (err) {
    await User.findByIdAndDelete(user._id);
    throw err;
  }

  await logAuditEvent({
    req,
    action: 'STUDENT_CREATED',
    entityType: 'StudentProfile',
    entityId: profile._id,
    hostelId: hostel._id,
    messId: mess._id,
    summary: `Enrolled student ${rollNumber} (${email}) in ${hostel.code}/${mess.code}`,
  });

  const populated = await populateStudentQuery(
    StudentProfile.findById(profile._id)
  );

  res.status(201).json({
    success: true,
    message: 'Student enrolled successfully',
    data: populated,
  });
});

export const updateStudent = asyncHandler(async (req, res) => {
  const profile = await StudentProfile.findById(req.params.studentId);
  if (!profile) {
    throw new ApiError(404, 'Student not found');
  }

  if (
    req.user.role === ROLES.HOSTEL_ADMIN &&
    String(profile.hostelId) !== String(req.user.hostelId)
  ) {
    throw new ApiError(403, 'Access denied: student belongs to another hostel');
  }

  const { fullName, phone, status, ...profileUpdates } = req.body;
  Object.assign(profile, profileUpdates);
  if (status) {
    profile.status = status;
  }
  await profile.save();

  const userUpdates = {};
  if (fullName !== undefined) userUpdates.fullName = fullName;
  if (phone !== undefined) userUpdates.phone = phone;
  if (status === 'active') {
    userUpdates.isActive = true;
  } else if (status === 'inactive' || status === 'graduated') {
    userUpdates.isActive = false;
  }

  if (Object.keys(userUpdates).length > 0) {
    const userUpdateOp = { $set: userUpdates };
    if (userUpdates.isActive === false) {
      userUpdateOp.$inc = { tokenVersion: 1 };
    }
    await User.findByIdAndUpdate(profile.userId, userUpdateOp);
  }

  await logAuditEvent({
    req,
    action: 'STUDENT_UPDATED',
    entityType: 'StudentProfile',
    entityId: profile._id,
    hostelId: profile.hostelId,
    messId: profile.messId,
    summary: `Updated student ${profile.rollNumber}`,
    metadata: { updatedFields: Object.keys(req.body) },
  });

  const populated = await populateStudentQuery(
    StudentProfile.findById(profile._id)
  );

  res.status(200).json({
    success: true,
    message: 'Student updated successfully',
    data: populated,
  });
});

/**
 * Transfers a student between hostels/messes (Central Admin only).
 * Keeps User and StudentProfile synchronized and revokes old JWTs so stale scope claims cannot persist.
 */
export const transferStudent = asyncHandler(async (req, res) => {
  const { targetHostelId, targetMessId, targetRoomNumber, reason } = req.body;

  const profile = await StudentProfile.findById(req.params.studentId);
  if (!profile) {
    throw new ApiError(404, 'Student not found');
  }

  if (
    String(profile.hostelId) === String(targetHostelId) &&
    String(profile.messId) === String(targetMessId) &&
    profile.roomNumber === targetRoomNumber
  ) {
    throw new ApiError(400, 'Target hostel, mess, and room match the current assignment');
  }

  const [{ hostel: targetHostel, mess: targetMess }, previousHostel, previousMess] =
    await Promise.all([
      verifyHostelAndMessPair(targetHostelId, targetMessId),
      Hostel.findById(profile.hostelId).select('name code'),
      Mess.findById(profile.messId).select('name code'),
    ]);

  const previous = {
    hostelId: profile.hostelId,
    hostelCode: previousHostel?.code || null,
    messId: profile.messId,
    messCode: previousMess?.code || null,
    roomNumber: profile.roomNumber,
  };

  profile.hostelId = targetHostel._id;
  profile.messId = targetMess._id;
  profile.roomNumber = targetRoomNumber;
  profile.status = 'active';
  await profile.save();

  await User.findByIdAndUpdate(profile.userId, {
    $set: {
      hostelId: targetHostel._id,
      messId: targetMess._id,
      isActive: true,
    },
    $inc: { tokenVersion: 1 },
  });

  await logAuditEvent({
    req,
    action: 'STUDENT_TRANSFERRED',
    entityType: 'StudentProfile',
    entityId: profile._id,
    hostelId: targetHostel._id,
    messId: targetMess._id,
    summary: `Transferred ${profile.rollNumber} from ${previous.hostelCode || 'N/A'}/${previous.messCode || 'N/A'} to ${targetHostel.code}/${targetMess.code}`,
    metadata: {
      reason,
      previous,
      target: {
        hostelId: targetHostel._id,
        hostelCode: targetHostel.code,
        messId: targetMess._id,
        messCode: targetMess.code,
        roomNumber: targetRoomNumber,
      },
    },
  });

  const populated = await populateStudentQuery(
    StudentProfile.findById(profile._id)
  );

  res.status(200).json({
    success: true,
    message: 'Student transferred successfully',
    data: populated,
  });
});
