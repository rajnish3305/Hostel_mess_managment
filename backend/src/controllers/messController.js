import { Mess, StudentProfile } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAuditEvent } from '../utils/audit.js';
import { ROLES } from '../utils/constants.js';

export const listMesses = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === ROLES.CENTRAL_ADMIN) {
    if (req.query.hostelId) {
      filter.hostelId = req.query.hostelId;
    }
  } else if (req.user.role === ROLES.HOSTEL_ADMIN) {
    filter.hostelId = req.user.hostelId;
  } else {
    filter._id = req.user.messId;
  }

  const messes = await Mess.find(filter)
    .populate('hostelId', 'name code type currency isActive')
    .sort({ code: 1 });

  res.status(200).json({
    success: true,
    count: messes.length,
    data: messes,
  });
});

export const getMessById = asyncHandler(async (req, res) => {
  const mess = await Mess.findById(req.params.messId).populate(
    'hostelId',
    'name code type currency isActive'
  );
  if (!mess) {
    throw new ApiError(404, 'Mess not found');
  }

  const activeDiners = await StudentProfile.countDocuments({
    messId: mess._id,
    status: 'active',
  });

  res.status(200).json({
    success: true,
    data: {
      ...mess.toJSON(),
      stats: { activeDiners },
    },
  });
});

export const updateMess = asyncHandler(async (req, res) => {
  const mess = await Mess.findById(req.params.messId);
  if (!mess) {
    throw new ApiError(404, 'Mess not found');
  }

  const updates = req.body;
  if (updates.operatingHours) {
    mess.operatingHours = {
      ...mess.operatingHours.toObject(),
      ...updates.operatingHours,
    };
    delete updates.operatingHours;
  }

  Object.assign(mess, updates);
  await mess.save();

  await logAuditEvent({
    req,
    action: 'MESS_UPDATED',
    entityType: 'Mess',
    entityId: mess._id,
    hostelId: mess.hostelId,
    messId: mess._id,
    summary: `Updated mess ${mess.name} (${mess.code})`,
    metadata: { updatedFields: Object.keys(req.body) },
  });

  res.status(200).json({
    success: true,
    message: 'Mess updated successfully',
    data: mess,
  });
});
