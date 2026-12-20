import {
  Expense,
  InventoryItem,
  Mess,
  StockMovement,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAuditEvent } from '../utils/audit.js';
import { ROLES } from '../utils/constants.js';
import { getTodayDateString } from '../utils/dates.js';
import { escapeRegex } from '../utils/regex.js';

const assertItemAccess = (req, item) => {
  if (req.user.role === ROLES.CENTRAL_ADMIN) return;
  if (req.user.role === ROLES.HOSTEL_ADMIN) {
    if (String(item.hostelId) !== String(req.user.hostelId)) {
      throw new ApiError(403, 'Access denied: inventory item belongs to another hostel');
    }
    return;
  }
  if (String(item.messId) !== String(req.user.messId)) {
    throw new ApiError(403, 'Access denied: inventory item belongs to another mess');
  }
};

export const listInventory = asyncHandler(async (req, res) => {
  const { category, lowStockOnly, search, isActive } = req.query;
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
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  if (lowStockOnly === 'true') {
    filter.$expr = { $lte: ['$quantity', '$lowStockThreshold'] };
  }
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { sku: pattern }];
  }

  const items = await InventoryItem.find(filter)
    .populate('messId', 'name code')
    .sort({ category: 1, name: 1 });

  const lowStockCount = items.filter((item) => item.isLowStock && item.isActive).length;

  res.status(200).json({
    success: true,
    count: items.length,
    lowStockCount,
    data: items,
  });
});

export const createInventoryItem = asyncHandler(async (req, res) => {
  const {
    messId,
    name,
    sku,
    category,
    unit,
    lowStockThreshold,
    initialQuantity,
    initialTotalCostPaise,
  } = req.body;

  const mess = await Mess.findById(messId);
  if (!mess) {
    throw new ApiError(404, 'Mess not found');
  }

  const existing = await InventoryItem.findOne({ messId: mess._id, name });
  if (existing) {
    throw new ApiError(409, `Inventory item "${name}" already exists in ${mess.name}`);
  }

  const lastUnitCostPaise =
    initialQuantity > 0 && initialTotalCostPaise > 0
      ? Math.round(initialTotalCostPaise / initialQuantity)
      : 0;

  const item = await InventoryItem.create({
    hostelId: mess.hostelId,
    messId: mess._id,
    name,
    sku,
    category,
    unit,
    quantity: initialQuantity,
    lowStockThreshold,
    lastUnitCostPaise,
    lastRestockedAt: initialQuantity > 0 ? new Date() : null,
  });

  if (initialQuantity > 0) {
    await StockMovement.create({
      hostelId: mess.hostelId,
      messId: mess._id,
      itemId: item._id,
      movementType: 'stock_in',
      quantityDelta: initialQuantity,
      balanceAfter: initialQuantity,
      totalCostPaise: initialTotalCostPaise,
      movementDate: getTodayDateString(),
      notes: 'Initial opening stock',
      recordedBy: req.user._id,
    });
  }

  await logAuditEvent({
    req,
    action: 'INVENTORY_ITEM_CREATED',
    entityType: 'InventoryItem',
    entityId: item._id,
    hostelId: mess.hostelId,
    messId: mess._id,
    summary: `Created inventory item "${item.name}" (${initialQuantity} ${unit}) in ${mess.code}`,
  });

  res.status(201).json({
    success: true,
    message: 'Inventory item created successfully',
    data: item,
  });
});

export const updateInventoryItem = asyncHandler(async (req, res) => {
  const item = await InventoryItem.findById(req.params.itemId);
  if (!item) {
    throw new ApiError(404, 'Inventory item not found');
  }
  assertItemAccess(req, item);

  Object.assign(item, req.body);
  await item.save();

  await logAuditEvent({
    req,
    action: 'INVENTORY_ITEM_UPDATED',
    entityType: 'InventoryItem',
    entityId: item._id,
    hostelId: item.hostelId,
    messId: item.messId,
    summary: `Updated inventory item "${item.name}"`,
    metadata: { updatedFields: Object.keys(req.body) },
  });

  res.status(200).json({
    success: true,
    message: 'Inventory item updated successfully',
    data: item,
  });
});

export const recordStockMovement = asyncHandler(async (req, res) => {
  const {
    movementType,
    quantity,
    movementDate,
    totalCostPaise,
    supplier,
    referenceNumber,
    paymentMethod,
    createExpense,
    expenseCategory,
    notes,
  } = req.body;

  const item = await InventoryItem.findById(req.params.itemId);
  if (!item) {
    throw new ApiError(404, 'Inventory item not found');
  }
  assertItemAccess(req, item);

  if (!item.isActive) {
    throw new ApiError(400, `Inventory item "${item.name}" is inactive`);
  }

  let delta;
  if (movementType === 'stock_in') {
    delta = Math.abs(quantity);
  } else if (movementType === 'stock_out' || movementType === 'wastage') {
    delta = -Math.abs(quantity);
  } else {
    delta = quantity;
  }

  const updateQuery = { _id: item._id };
  if (delta < 0) {
    updateQuery.quantity = { $gte: Math.abs(delta) };
  }

  const setFields = {};
  if (movementType === 'stock_in') {
    setFields.lastRestockedAt = new Date();
    if (totalCostPaise > 0) {
      setFields.lastUnitCostPaise = Math.round(totalCostPaise / Math.abs(delta));
    }
  }

  const updatedItem = await InventoryItem.findOneAndUpdate(
    updateQuery,
    {
      $inc: { quantity: delta },
      ...(Object.keys(setFields).length > 0 ? { $set: setFields } : {}),
    },
    { new: true }
  );

  if (!updatedItem) {
    throw new ApiError(
      409,
      `Insufficient stock for "${item.name}". Available: ${item.quantity} ${item.unit}, requested deduction: ${Math.abs(delta)} ${item.unit}`
    );
  }

  const balanceAfter = Number(updatedItem.quantity.toFixed(4));

  let createdExpense = null;
  if (createExpense) {
    createdExpense = await Expense.create({
      hostelId: item.hostelId,
      messId: item.messId,
      title: `Stock purchase: ${item.name} (${Math.abs(delta)} ${item.unit})`,
      category: expenseCategory,
      amountPaise: totalCostPaise,
      expenseDate: movementDate,
      vendor: supplier,
      invoiceNumber: referenceNumber,
      paymentMethod,
      notes: notes || `Auto-linked from stock_in of ${item.name}`,
      inventoryItemId: item._id,
      recordedBy: req.user._id,
    });
  }

  const movement = await StockMovement.create({
    hostelId: item.hostelId,
    messId: item.messId,
    itemId: item._id,
    movementType,
    quantityDelta: delta,
    balanceAfter,
    totalCostPaise,
    supplier,
    referenceNumber,
    movementDate,
    notes,
    expenseId: createdExpense ? createdExpense._id : null,
    recordedBy: req.user._id,
  });

  await logAuditEvent({
    req,
    action: 'STOCK_MOVEMENT_RECORDED',
    entityType: 'StockMovement',
    entityId: movement._id,
    hostelId: item.hostelId,
    messId: item.messId,
    summary: `${movementType} (${delta > 0 ? '+' : ''}${delta} ${item.unit}) on "${item.name}"; balance: ${balanceAfter}`,
    metadata: { movementType, delta, balanceAfter, totalCostPaise, expenseId: createdExpense?._id || null },
  });

  res.status(201).json({
    success: true,
    message: 'Stock movement recorded successfully',
    data: {
      item: updatedItem,
      movement,
      ...(createdExpense ? { expense: createdExpense } : {}),
    },
  });
});

export const listStockMovements = asyncHandler(async (req, res) => {
  const { itemId, movementType, fromDate, toDate, page, limit } = req.query;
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

  if (itemId) filter.itemId = itemId;
  if (movementType) filter.movementType = movementType;
  if (fromDate || toDate) {
    filter.movementDate = {};
    if (fromDate) filter.movementDate.$gte = fromDate;
    if (toDate) filter.movementDate.$lte = toDate;
  }

  const skip = (page - 1) * limit;
  const [movements, total] = await Promise.all([
    StockMovement.find(filter)
      .populate('itemId', 'name unit category sku')
      .populate('messId', 'name code')
      .populate('recordedBy', 'fullName role')
      .sort({ movementDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    StockMovement.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: movements,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});
