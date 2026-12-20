import mongoose from 'mongoose';
import { Mess, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ROLES } from '../utils/constants.js';
import { verifyAccessToken } from '../utils/jwt.js';

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  return token || null;
};

const extractScopedId = (req, field, source) => {
  if (source === 'params') return req.params?.[field] ?? null;
  if (source === 'body') return req.body?.[field] ?? null;
  if (source === 'query') return req.query?.[field] ?? null;
  return req.params?.[field] ?? req.body?.[field] ?? req.query?.[field] ?? null;
};

const assertValidObjectId = (id, label) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label} identifier`);
  }
};

/**
 * Verifies the Bearer JWT, loads the live user record from MongoDB,
 * ensures the account is active, and confirms tokenVersion has not been revoked.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    throw new ApiError(401, 'Authentication token is required');
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Authentication token has expired');
    }
    throw new ApiError(401, 'Invalid authentication token');
  }

  if (!decoded?.sub || !mongoose.Types.ObjectId.isValid(decoded.sub)) {
    throw new ApiError(401, 'Invalid authentication token payload');
  }

  const user = await User.findById(decoded.sub).select('+tokenVersion');
  if (!user) {
    throw new ApiError(401, 'User account no longer exists');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account has been deactivated. Contact administration.');
  }

  if ((decoded.tv ?? -1) !== (user.tokenVersion ?? 0)) {
    throw new ApiError(401, 'Session has been revoked. Please sign in again.');
  }

  req.user = user;
  req.tokenPayload = decoded;
  next();
});

/**
 * Restricts route access to users matching one of the allowed roles.
 */
export const authorize = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required'));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new ApiError(403, 'You do not have permission to perform this action')
    );
  }

  return next();
};

/**
 * Enforces hostel-level data isolation.
 * - central_admin: unrestricted (may optionally filter by target hostelId).
 * - hostel_admin / mess_manager / student: restricted strictly to req.user.hostelId.
 * Attaches req.hostelScope (string | null) for downstream query scoping.
 */
export const scopeToHostel = (source = 'auto') => (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required'));
  }

  const rawTarget = extractScopedId(req, 'hostelId', source);
  const targetHostelId = rawTarget ? String(rawTarget).trim() : null;

  if (targetHostelId) {
    if (!mongoose.Types.ObjectId.isValid(targetHostelId)) {
      return next(new ApiError(400, 'Invalid hostelId identifier'));
    }
  }

  if (req.user.role === ROLES.CENTRAL_ADMIN) {
    req.hostelScope = targetHostelId || null;
    return next();
  }

  if (!req.user.hostelId) {
    return next(new ApiError(403, 'Your account is not assigned to any hostel'));
  }

  const assignedHostelId = String(req.user.hostelId);
  if (targetHostelId && targetHostelId !== assignedHostelId) {
    return next(
      new ApiError(403, 'Access denied: you cannot access another hostel')
    );
  }

  req.hostelScope = assignedHostelId;
  return next();
};

/**
 * Enforces mess-level data isolation.
 * - central_admin: unrestricted (may optionally filter by target messId).
 * - hostel_admin: may only access messes that belong to their assigned hostelId.
 * - mess_manager / student: restricted strictly to req.user.messId.
 * Attaches req.messScope (string | null) for downstream query scoping.
 */
export const scopeToMess = (source = 'auto') =>
  asyncHandler(async (req, _res, next) => {
    if (!req.user) {
      throw new ApiError(401, 'Authentication required');
    }

    const rawTarget = extractScopedId(req, 'messId', source);
    const targetMessId = rawTarget ? String(rawTarget).trim() : null;

    if (targetMessId) {
      assertValidObjectId(targetMessId, 'messId');
    }

    if (req.user.role === ROLES.CENTRAL_ADMIN) {
      req.messScope = targetMessId || null;
      return next();
    }

    if (req.user.role === ROLES.HOSTEL_ADMIN) {
      if (!req.user.hostelId) {
        throw new ApiError(403, 'Your account is not assigned to any hostel');
      }
      if (targetMessId) {
        const mess = await Mess.findById(targetMessId).select('hostelId');
        if (!mess) {
          throw new ApiError(404, 'Mess not found');
        }
        if (String(mess.hostelId) !== String(req.user.hostelId)) {
          throw new ApiError(
            403,
            'Access denied: this mess does not belong to your hostel'
          );
        }
        req.messScope = targetMessId;
      } else {
        req.messScope = null;
      }
      return next();
    }

    if (!req.user.messId) {
      throw new ApiError(403, 'Your account is not assigned to any mess');
    }

    const assignedMessId = String(req.user.messId);
    if (targetMessId && targetMessId !== assignedMessId) {
      throw new ApiError(
        403,
        'Access denied: you cannot access another mess'
      );
    }

    req.messScope = assignedMessId;
    return next();
  });

/**
 * Allows a user to access their own resource (matching req.params[paramName]),
 * or allows one of the explicitly permitted elevated roles (still combine with
 * scopeToHostel/scopeToMess for hostel-level isolation!).
 */
export const scopeToSelfOrRoles = (paramName = 'userId', ...elevatedRoles) => (
  req,
  _res,
  next
) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required'));
  }

  const targetUserId = req.params?.[paramName];
  if (targetUserId && String(targetUserId) === String(req.user._id)) {
    return next();
  }

  if (elevatedRoles.includes(req.user.role)) {
    return next();
  }

  return next(
    new ApiError(403, 'Access denied: you can only access your own record')
  );
};
