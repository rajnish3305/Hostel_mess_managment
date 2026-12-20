import { z } from 'zod';
import {
  EXPENSE_CATEGORIES,
  INVENTORY_CATEGORIES,
  INVENTORY_UNITS,
  PAYMENT_METHODS,
  STOCK_MOVEMENT_TYPES,
} from '../utils/constants.js';
import { objectIdSchema } from './managementValidators.js';
import { dateStringSchema } from './mealValidators.js';

// --- Inventory ---
export const createInventoryItemSchema = {
  body: z.object({
    messId: objectIdSchema,
    name: z.string().trim().min(2).max(100),
    sku: z.string().trim().toUpperCase().max(30).optional().default(''),
    category: z.enum(INVENTORY_CATEGORIES),
    unit: z.enum(INVENTORY_UNITS),
    lowStockThreshold: z.coerce.number().min(0).default(0),
    initialQuantity: z.coerce.number().min(0).default(0),
    initialTotalCostPaise: z.coerce.number().int().min(0).default(0),
  }),
};

export const updateInventoryItemSchema = {
  params: z.object({ itemId: objectIdSchema }),
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      sku: z.string().trim().toUpperCase().max(30).optional(),
      category: z.enum(INVENTORY_CATEGORIES).optional(),
      unit: z.enum(INVENTORY_UNITS).optional(),
      lowStockThreshold: z.coerce.number().min(0).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const listInventorySchema = {
  query: z.object({
    hostelId: objectIdSchema.optional(),
    messId: objectIdSchema.optional(),
    category: z.enum(INVENTORY_CATEGORIES).optional(),
    lowStockOnly: z.enum(['true', 'false']).optional(),
    search: z.string().trim().max(100).optional(),
    isActive: z.enum(['true', 'false']).optional(),
  }),
};

export const itemIdParamSchema = {
  params: z.object({ itemId: objectIdSchema }),
};

export const recordStockMovementSchema = {
  params: z.object({ itemId: objectIdSchema }),
  body: z
    .object({
      movementType: z.enum(STOCK_MOVEMENT_TYPES),
      quantity: z.coerce.number().refine((v) => Number.isFinite(v) && v !== 0, {
        message: 'Quantity must be a non-zero number',
      }),
      movementDate: dateStringSchema,
      totalCostPaise: z.coerce.number().int().min(0).optional().default(0),
      supplier: z.string().trim().max(150).optional().default(''),
      referenceNumber: z.string().trim().max(60).optional().default(''),
      paymentMethod: z.enum(PAYMENT_METHODS).optional().default('bank_transfer'),
      createExpense: z.boolean().optional().default(false),
      expenseCategory: z.enum(EXPENSE_CATEGORIES).optional().default('groceries'),
      notes: z.string().trim().max(300).optional().default(''),
    })
    .refine(
      (d) =>
        d.movementType === 'adjustment' || d.quantity > 0,
      {
        message: 'Quantity must be greater than zero for stock_in, stock_out, and wastage',
        path: ['quantity'],
      }
    )
    .refine(
      (d) => !d.createExpense || (d.movementType === 'stock_in' && d.totalCostPaise > 0),
      {
        message: 'createExpense requires movementType="stock_in" and totalCostPaise > 0',
        path: ['createExpense'],
      }
    ),
};

export const listStockMovementsSchema = {
  query: z.object({
    itemId: objectIdSchema.optional(),
    messId: objectIdSchema.optional(),
    hostelId: objectIdSchema.optional(),
    movementType: z.enum(STOCK_MOVEMENT_TYPES).optional(),
    fromDate: dateStringSchema.optional(),
    toDate: dateStringSchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  }),
};

// --- Expenses ---
export const createExpenseSchema = {
  body: z.object({
    messId: objectIdSchema,
    title: z.string().trim().min(2).max(150),
    category: z.enum(EXPENSE_CATEGORIES),
    amountPaise: z.coerce.number().int().min(1, 'Amount must be at least 1 paisa'),
    expenseDate: dateStringSchema,
    vendor: z.string().trim().max(150).optional().default(''),
    invoiceNumber: z.string().trim().max(60).optional().default(''),
    paymentMethod: z.enum(PAYMENT_METHODS).default('bank_transfer'),
    notes: z.string().trim().max(300).optional().default(''),
    inventoryItemId: objectIdSchema.optional().nullable(),
  }),
};

export const listExpensesSchema = {
  query: z
    .object({
      hostelId: objectIdSchema.optional(),
      messId: objectIdSchema.optional(),
      category: z.enum(EXPENSE_CATEGORIES).optional(),
      status: z.enum(['recorded', 'voided']).optional(),
      fromDate: dateStringSchema.optional(),
      toDate: dateStringSchema.optional(),
      search: z.string().trim().max(100).optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(25),
    })
    .refine(
      (q) => !q.fromDate || !q.toDate || q.fromDate <= q.toDate,
      { message: 'fromDate must be on or before toDate', path: ['fromDate'] }
    ),
};

export const voidExpenseSchema = {
  params: z.object({ expenseId: objectIdSchema }),
  body: z.object({
    reason: z.string().trim().min(3, 'A void reason is required').max(300),
  }),
};

export const expenseSummarySchema = {
  query: z
    .object({
      hostelId: objectIdSchema.optional(),
      messId: objectIdSchema.optional(),
      fromDate: dateStringSchema,
      toDate: dateStringSchema,
    })
    .refine((q) => q.fromDate <= q.toDate, {
      message: 'fromDate must be on or before toDate',
      path: ['fromDate'],
    }),
};
