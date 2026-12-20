import mongoose from 'mongoose';
import { Expense, InventoryItem, Mess } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAuditEvent } from '../utils/audit.js';
import { ROLES } from '../utils/constants.js';
import { escapeRegex } from '../utils/regex.js';

export const createExpense = asyncHandler(async (req, res) => {
  const {
    messId,
    title,
    category,
    amountPaise,
    expenseDate,
    vendor,
    invoiceNumber,
    paymentMethod,
    notes,
    inventoryItemId,
  } = req.body;

  const mess = await Mess.findById(messId);
  if (!mess) {
    throw new ApiError(404, 'Mess not found');
  }

  if (inventoryItemId) {
    const invItem = await InventoryItem.findById(inventoryItemId).select('messId');
    if (!invItem) {
      throw new ApiError(404, 'Referenced inventory item not found');
    }
    if (String(invItem.messId) !== String(mess._id)) {
      throw new ApiError(
        400,
        'Referenced inventory item does not belong to this mess'
      );
    }
  }

  const expense = await Expense.create({
    hostelId: mess.hostelId,
    messId: mess._id,
    title,
    category,
    amountPaise,
    expenseDate,
    vendor,
    invoiceNumber,
    paymentMethod,
    notes,
    inventoryItemId: inventoryItemId || null,
    recordedBy: req.user._id,
  });

  await logAuditEvent({
    req,
    action: 'EXPENSE_RECORDED',
    entityType: 'Expense',
    entityId: expense._id,
    hostelId: mess.hostelId,
    messId: mess._id,
    summary: `Recorded expense "${title}" (${amountPaise} paise) in ${mess.code}`,
    metadata: { category, amountPaise, expenseDate, invoiceNumber },
  });

  res.status(201).json({
    success: true,
    message: 'Expense recorded successfully',
    data: expense,
  });
});

export const listExpenses = asyncHandler(async (req, res) => {
  const {
    category,
    status,
    fromDate,
    toDate,
    search,
    page,
    limit,
  } = req.query;

  const filter = {};
  if (req.user.role === ROLES.CENTRAL_ADMIN) {
    if (req.hostelScope) filter.hostelId = req.hostelScope;
    if (req.messScope) filter.messId = req.messScope;
  } else if (req.user.role === ROLES.HOSTEL_ADMIN) {
    filter.hostelId = req.user.hostelId;
    if (req.messScope) filter.messId = req.messScope;
  } else {
    filter.hostelId = req.user.hostelId;
    filter.messId = req.user.messId;
  }

  if (category) filter.category = category;
  if (status) filter.status = status;
  if (fromDate || toDate) {
    filter.expenseDate = {};
    if (fromDate) filter.expenseDate.$gte = fromDate;
    if (toDate) filter.expenseDate.$lte = toDate;
  }
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { title: pattern },
      { vendor: pattern },
      { invoiceNumber: pattern },
    ];
  }

  const skip = (page - 1) * limit;
  const [expenses, total] = await Promise.all([
    Expense.find(filter)
      .populate('messId', 'name code')
      .populate('hostelId', 'name code currency')
      .populate('recordedBy', 'fullName role')
      .populate('voidedBy', 'fullName role')
      .sort({ expenseDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Expense.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: expenses,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

export const voidExpense = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const expense = await Expense.findById(req.params.expenseId);
  if (!expense) {
    throw new ApiError(404, 'Expense not found');
  }

  if (
    req.user.role === ROLES.HOSTEL_ADMIN &&
    String(expense.hostelId) !== String(req.user.hostelId)
  ) {
    throw new ApiError(403, 'Access denied: expense belongs to another hostel');
  }

  if (expense.status === 'voided') {
    throw new ApiError(409, 'Expense is already voided');
  }

  expense.status = 'voided';
  expense.voidReason = reason;
  expense.voidedBy = req.user._id;
  expense.voidedAt = new Date();
  await expense.save();

  await logAuditEvent({
    req,
    action: 'EXPENSE_VOIDED',
    entityType: 'Expense',
    entityId: expense._id,
    hostelId: expense.hostelId,
    messId: expense.messId,
    summary: `Voided expense "${expense.title}" (${expense.amountPaise} paise)`,
    metadata: { reason, amountPaise: expense.amountPaise },
  });

  res.status(200).json({
    success: true,
    message: 'Expense voided successfully',
    data: expense,
  });
});

export const getExpenseSummary = asyncHandler(async (req, res) => {
  const { fromDate, toDate } = req.query;
  const match = {
    expenseDate: { $gte: fromDate, $lte: toDate },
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

  const [byCategory, byHostel, statusTotals] = await Promise.all([
    Expense.aggregate([
      { $match: { ...match, status: 'recorded' } },
      {
        $group: {
          _id: '$category',
          totalPaise: { $sum: '$amountPaise' },
          count: { $sum: 1 },
        },
      },
      { $project: { _id: 0, category: '$_id', totalPaise: 1, count: 1 } },
      { $sort: { totalPaise: -1 } },
    ]),
    Expense.aggregate([
      { $match: { ...match, status: 'recorded' } },
      {
        $group: {
          _id: { hostelId: '$hostelId', messId: '$messId' },
          totalPaise: { $sum: '$amountPaise' },
          count: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: 'hostels',
          localField: '_id.hostelId',
          foreignField: '_id',
          as: 'hostel',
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
      { $unwind: '$hostel' },
      { $unwind: '$mess' },
      {
        $project: {
          _id: 0,
          hostelId: '$_id.hostelId',
          hostelCode: '$hostel.code',
          hostelName: '$hostel.name',
          messId: '$_id.messId',
          messCode: '$mess.code',
          messName: '$mess.name',
          totalPaise: 1,
          count: 1,
        },
      },
      { $sort: { hostelCode: 1 } },
    ]),
    Expense.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$status',
          totalPaise: { $sum: '$amountPaise' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const recordedRow = statusTotals.find((s) => s._id === 'recorded');
  const voidedRow = statusTotals.find((s) => s._id === 'voided');

  res.status(200).json({
    success: true,
    data: {
      fromDate,
      toDate,
      recordedTotalPaise: recordedRow?.totalPaise || 0,
      recordedCount: recordedRow?.count || 0,
      voidedTotalPaise: voidedRow?.totalPaise || 0,
      voidedCount: voidedRow?.count || 0,
      byCategory,
      byHostel,
    },
  });
});
