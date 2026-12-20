import { User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAuditEvent } from '../utils/audit.js';
import { ROLES } from '../utils/constants.js';
import { escapeRegex } from '../utils/regex.js';
import { verifyHostelAndMessPair } from '../utils/scopeChecks.js';

export const listUsers = asyncHandler(async (req, res) => {
  const { role, hostelId, messId, isActive, search, page, limit } = req.query;
  const filter = {};

  if (req.user.role === ROLES.CENTRAL_ADMIN) {
    if (hostelId) filter.hostelId = hostelId;
    if (messId) filter.messId = messId;
  } else {
    // hostel_admin is locked strictly to their own hostel
    filter.hostelId = req.user.hostelId;
    if (messId) filter.messId = messId;
  }

  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive === 'true';

  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ fullName: pattern }, { email: pattern }, { phone: pattern }];
  }

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter)
      .populate('hostelId', 'name code')
      .populate('messId', 'name code')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: users,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

export const createStaff = asyncHandler(async (req, res) => {
  const { fullName, email, password, role, phone, hostelId, messId } = req.body;

  // Hostel admins may only create mess managers inside their own hostel.
  if (req.user.role === ROLES.HOSTEL_ADMIN) {
    if (role !== ROLES.MESS_MANAGER) {
      throw new ApiError(
        403,
        'Hostel admins may only create mess_manager accounts'
      );
    }
    if (String(hostelId) !== String(req.user.hostelId)) {
      throw new ApiError(
        403,
        'Access denied: you can only assign staff within your own hostel'
      );
    }
  }

  const { hostel, mess } = await verifyHostelAndMessPair(
    hostelId,
    role === ROLES.MESS_MANAGER ? messId : null
  );

  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'A user with this email already exists');
  }

  const passwordHash = await User.hashPassword(password);
  const staff = await User.create({
    fullName,
    email,
    passwordHash,
    role,
    phone,
    hostelId: hostel._id,
    messId: role === ROLES.MESS_MANAGER ? mess._id : null,
  });

  await logAuditEvent({
    req,
    action: 'STAFF_CREATED',
    entityType: 'User',
    entityId: staff._id,
    hostelId: hostel._id,
    messId: staff.messId,
    summary: `Created ${role} account for ${staff.email} in ${hostel.code}`,
  });

  const populated = await User.findById(staff._id)
    .populate('hostelId', 'name code')
    .populate('messId', 'name code');

  res.status(201).json({
    success: true,
    message: 'Staff account created successfully',
    data: populated,
  });
});

export const updateStaffStatus = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { isActive } = req.body;

  if (String(userId) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot change the active status of your own account');
  }

  const target = await User.findById(userId).select('+tokenVersion');
  if (!target) {
    throw new ApiError(404, 'User not found');
  }

  if (req.user.role === ROLES.HOSTEL_ADMIN) {
    if (String(target.hostelId) !== String(req.user.hostelId)) {
      throw new ApiError(403, 'Access denied: user belongs to another hostel');
    }
    if (target.role !== ROLES.MESS_MANAGER) {
      throw new ApiError(
        403,
        'Hostel admins may only update status for mess managers in their hostel'
      );
    }
  }

  target.isActive = isActive;
  if (!isActive) {
    // Revoke any active JWTs immediately when an account is deactivated.
    target.tokenVersion = (target.tokenVersion ?? 0) + 1;
  }
  await target.save();

  await logAuditEvent({
    req,
    action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entityType: 'User',
    entityId: target._id,
    hostelId: target.hostelId,
    messId: target.messId,
    summary: `${isActive ? 'Activated' : 'Deactivated'} user account ${target.email}`,
  });

  res.status(200).json({
    success: true,
    message: `User account ${isActive ? 'activated' : 'deactivated'} successfully`,
    data: target,
  });
});
