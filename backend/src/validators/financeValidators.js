import { z } from 'zod';
import { PAYMENT_METHODS } from '../utils/constants.js';
import { objectIdSchema } from './managementValidators.js';
import { dateStringSchema } from './mealValidators.js';

export const billingMonthSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'billingMonth must use YYYY-MM format');

// --- Billing ---
export const generateMonthlyBillsSchema = {
  body: z.object({
    messId: objectIdSchema,
    billingMonth: billingMonthSchema,
    billingMode: z.enum(['annual_plan', 'monthly_fixed', 'meal_based']).default('annual_plan'),
    dueDate: dateStringSchema,
    overrideRatePaise: z.coerce.number().int().min(1).optional(),
  }),
};

export const createBillSchema = {
  body: z
    .object({
      studentId: objectIdSchema,
      billingMonth: billingMonthSchema,
      billingMode: z.enum(['annual_plan', 'monthly_fixed', 'meal_based', 'custom']).default('custom'),
      description: z.string().trim().min(2).max(250),
      baseAmountPaise: z.coerce.number().int().min(0),
      discountPaise: z.coerce.number().int().min(0).default(0),
      lateFeePaise: z.coerce.number().int().min(0).default(0),
      dueDate: dateStringSchema,
    })
    .refine(
      (b) => b.baseAmountPaise - b.discountPaise + b.lateFeePaise > 0,
      {
        message: 'Total bill amount (base - discount + lateFee) must be greater than zero',
        path: ['baseAmountPaise'],
      }
    ),
};

export const listBillsSchema = {
  query: z.object({
    hostelId: objectIdSchema.optional(),
    messId: objectIdSchema.optional(),
    studentId: objectIdSchema.optional(),
    billingMonth: billingMonthSchema.optional(),
    status: z.enum(['unpaid', 'partial', 'paid', 'voided']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  }),
};

export const voidBillSchema = {
  params: z.object({ billId: objectIdSchema }),
  body: z.object({
    reason: z.string().trim().min(3).max(300),
  }),
};

// --- Payments ---
export const recordPaymentSchema = {
  body: z.object({
    studentId: objectIdSchema,
    billId: objectIdSchema.optional().nullable(),
    amountPaise: z.coerce.number().int().min(1, 'Payment amount must be at least 1 paisa'),
    paymentDate: dateStringSchema,
    paymentMethod: z.enum(PAYMENT_METHODS),
    transactionReference: z.string().trim().max(100).optional().default(''),
    notes: z.string().trim().max(300).optional().default(''),
  }),
};

export const reversePaymentSchema = {
  params: z.object({ paymentId: objectIdSchema }),
  body: z.object({
    reason: z.string().trim().min(3).max(300),
  }),
};

export const listPaymentsSchema = {
  query: z
    .object({
      hostelId: objectIdSchema.optional(),
      messId: objectIdSchema.optional(),
      studentId: objectIdSchema.optional(),
      billId: objectIdSchema.optional(),
      status: z.enum(['completed', 'reversed']).optional(),
      fromDate: dateStringSchema.optional(),
      toDate: dateStringSchema.optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(25),
    })
    .refine(
      (q) => !q.fromDate || !q.toDate || q.fromDate <= q.toDate,
      { message: 'fromDate must be on or before toDate', path: ['fromDate'] }
    ),
};

// --- Finance / Ledger / Reports ---
export const adjustmentSchema = {
  body: z.object({
    studentId: objectIdSchema,
    direction: z.enum(['debit', 'credit']),
    amountPaise: z.coerce.number().int().min(1),
    entryDate: dateStringSchema,
    description: z.string().trim().min(3).max(300),
  }),
};

export const ledgerQuerySchema = {
  query: z
    .object({
      fromDate: dateStringSchema.optional(),
      toDate: dateStringSchema.optional(),
    })
    .refine(
      (q) => !q.fromDate || !q.toDate || q.fromDate <= q.toDate,
      { message: 'fromDate must be on or before toDate', path: ['fromDate'] }
    ),
};

export const studentLedgerParamsSchema = {
  params: z.object({ studentId: objectIdSchema }),
  query: ledgerQuerySchema.query,
};

export const duesQuerySchema = {
  query: z.object({
    hostelId: objectIdSchema.optional(),
    messId: objectIdSchema.optional(),
    minDuePaise: z.coerce.number().int().min(1).default(1),
  }),
};

export const financeReportSchema = {
  query: z
    .object({
      hostelId: objectIdSchema.optional(),
      fromDate: dateStringSchema,
      toDate: dateStringSchema,
    })
    .refine((q) => q.fromDate <= q.toDate, {
      message: 'fromDate must be on or before toDate',
      path: ['fromDate'],
    }),
};
