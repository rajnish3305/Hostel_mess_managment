import { StudentProfile, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAuditEvent } from '../utils/audit.js';
import { ROLES } from '../utils/constants.js';
import { signAccessToken } from '../utils/jwt.js';

const loadPopulatedUser = (userId) =>
  User.findById(userId)
    .populate('hostelId', 'name code type currency isActive')
    .populate('messId', 'name code hostelId isActive');

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash +tokenVersion');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account has been deactivated. Contact administration.');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAccessToken(user);
  const safeUser = await loadPopulatedUser(user._id);

  let studentProfile = null;
  if (user.role === ROLES.STUDENT) {
    studentProfile = await StudentProfile.findOne({ userId: user._id });
  }

  await logAuditEvent({
    req,
    actorId: user._id,
    actorRole: user.role,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user._id,
    hostelId: user.hostelId,
    messId: user.messId,
    summary: `User signed in: ${user.email}`,
  });

  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: {
      token,
      user: safeUser,
      ...(studentProfile ? { studentProfile } : {}),
    },
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await loadPopulatedUser(req.user._id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  let studentProfile = null;
  if (user.role === ROLES.STUDENT) {
    studentProfile = await StudentProfile.findOne({ userId: user._id });
  }

  res.status(200).json({
    success: true,
    data: {
      user,
      ...(studentProfile ? { studentProfile } : {}),
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, {
    $inc: { tokenVersion: 1 },
  });

  await logAuditEvent({
    req,
    action: 'USER_LOGOUT',
    entityType: 'User',
    entityId: req.user._id,
    summary: `User signed out and revoked active tokens: ${req.user.email}`,
  });

  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+passwordHash +tokenVersion');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const isCurrentValid = await user.comparePassword(currentPassword);
  if (!isCurrentValid) {
    throw new ApiError(401, 'Current password is incorrect');
  }

  if (currentPassword === newPassword) {
    throw new ApiError(400, 'New password must be different from current password');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();

  const freshToken = signAccessToken(user);

  await logAuditEvent({
    req,
    action: 'PASSWORD_CHANGED',
    entityType: 'User',
    entityId: user._id,
    summary: `Password changed and previous sessions revoked: ${user.email}`,
  });

  res.status(200).json({
    success: true,
    message: 'Password updated successfully',
    data: {
      token: freshToken,
    },
  });
});
