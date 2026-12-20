import { Mess, WeeklyMenu } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAuditEvent } from '../utils/audit.js';
import { DAYS_OF_WEEK, ROLES } from '../utils/constants.js';

const groupByDay = (slots) => {
  const byDay = {};
  for (const day of DAYS_OF_WEEK) {
    byDay[day] = { breakfast: null, lunch: null, snacks: null, dinner: null };
  }
  for (const slot of slots) {
    if (byDay[slot.dayOfWeek]) {
      byDay[slot.dayOfWeek][slot.mealType] = slot;
    }
  }
  return byDay;
};

export const getWeeklyMenu = asyncHandler(async (req, res) => {
  const { dayOfWeek } = req.query;
  const filter = { isActive: true };

  if (req.user.role === ROLES.CENTRAL_ADMIN) {
    if (req.messScope) filter.messId = req.messScope;
  } else if (req.user.role === ROLES.HOSTEL_ADMIN) {
    filter.hostelId = req.user.hostelId;
    if (req.messScope) filter.messId = req.messScope;
  } else {
    filter.messId = req.user.messId;
  }

  if (dayOfWeek) filter.dayOfWeek = dayOfWeek;

  const slots = await WeeklyMenu.find(filter)
    .populate('messId', 'name code hostelId')
    .populate('updatedBy', 'fullName role')
    .sort({ dayOfWeek: 1, mealType: 1 });

  res.status(200).json({
    success: true,
    count: slots.length,
    data: {
      slots,
      ...(filter.messId ? { byDay: groupByDay(slots) } : {}),
    },
  });
});

export const upsertWeeklyMenuSlot = asyncHandler(async (req, res) => {
  const { messId, dayOfWeek, mealType, items, dietaryTags, notes } = req.body;

  const mess = await Mess.findById(messId);
  if (!mess) {
    throw new ApiError(404, 'Mess not found');
  }
  if (!mess.isActive) {
    throw new ApiError(400, `Mess "${mess.name}" is currently inactive`);
  }

  const slot = await WeeklyMenu.findOneAndUpdate(
    { messId: mess._id, dayOfWeek, mealType },
    {
      $set: {
        hostelId: mess.hostelId,
        messId: mess._id,
        dayOfWeek,
        mealType,
        items,
        dietaryTags,
        notes,
        isActive: true,
        updatedBy: req.user._id,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  ).populate('updatedBy', 'fullName role');

  await logAuditEvent({
    req,
    action: 'MENU_UPDATED',
    entityType: 'WeeklyMenu',
    entityId: slot._id,
    hostelId: mess.hostelId,
    messId: mess._id,
    summary: `Updated ${dayOfWeek} ${mealType} menu for ${mess.code}`,
    metadata: { itemsCount: items.length, dietaryTags },
  });

  res.status(200).json({
    success: true,
    message: 'Weekly menu slot saved successfully',
    data: slot,
  });
});

export const deleteWeeklyMenuSlot = asyncHandler(async (req, res) => {
  const slot = await WeeklyMenu.findById(req.params.menuId);
  if (!slot) {
    throw new ApiError(404, 'Menu slot not found');
  }

  if (
    req.user.role === ROLES.HOSTEL_ADMIN &&
    String(slot.hostelId) !== String(req.user.hostelId)
  ) {
    throw new ApiError(403, 'Access denied: menu belongs to another hostel');
  }

  if (
    req.user.role === ROLES.MESS_MANAGER &&
    String(slot.messId) !== String(req.user.messId)
  ) {
    throw new ApiError(403, 'Access denied: menu belongs to another mess');
  }

  await WeeklyMenu.findByIdAndDelete(slot._id);

  await logAuditEvent({
    req,
    action: 'MENU_DELETED',
    entityType: 'WeeklyMenu',
    entityId: slot._id,
    hostelId: slot.hostelId,
    messId: slot.messId,
    summary: `Deleted ${slot.dayOfWeek} ${slot.mealType} menu slot`,
  });

  res.status(200).json({
    success: true,
    message: 'Menu slot deleted successfully',
  });
});
