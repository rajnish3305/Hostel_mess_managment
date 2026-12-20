import { z } from 'zod';
import {
  DAYS_OF_WEEK,
  DIETARY_PREFERENCES,
  MEAL_ATTENDANCE_STATUSES,
  MEAL_TYPES,
} from '../utils/constants.js';
import { isValidDateString } from '../utils/dates.js';
import { objectIdSchema } from './managementValidators.js';

export const dateStringSchema = z
  .string()
  .trim()
  .refine(isValidDateString, 'Must be a valid calendar date in YYYY-MM-DD format');

// --- Weekly Menu ---
export const listWeeklyMenuSchema = {
  query: z.object({
    messId: objectIdSchema.optional(),
    dayOfWeek: z.enum(DAYS_OF_WEEK).optional(),
  }),
};

export const upsertWeeklyMenuSlotSchema = {
  body: z.object({
    messId: objectIdSchema,
    dayOfWeek: z.enum(DAYS_OF_WEEK),
    mealType: z.enum(MEAL_TYPES),
    items: z
      .array(z.string().trim().min(1).max(100))
      .min(1, 'Provide at least one dish/item')
      .max(30),
    dietaryTags: z.array(z.enum(DIETARY_PREFERENCES)).min(1).default(['veg']),
    notes: z.string().trim().max(300).optional().default(''),
  }),
};

export const menuIdParamSchema = {
  params: z.object({ menuId: objectIdSchema }),
};

// --- Meal Attendance & Opt-out ---
export const recordBulkAttendanceSchema = {
  body: z.object({
    messId: objectIdSchema,
    serviceDate: dateStringSchema,
    mealType: z.enum(MEAL_TYPES),
    entries: z
      .array(
        z.object({
          studentId: objectIdSchema,
          status: z.enum(MEAL_ATTENDANCE_STATUSES),
          notes: z.string().trim().max(200).optional().default(''),
        })
      )
      .min(1, 'Provide at least one attendance entry')
      .max(500),
  }),
};

export const studentOptOutSchema = {
  body: z.object({
    serviceDate: dateStringSchema,
    mealType: z.enum(MEAL_TYPES),
    action: z.enum(['opt_out', 'opt_in']).default('opt_out'),
    notes: z.string().trim().max(200).optional().default(''),
  }),
};

export const myMealsQuerySchema = {
  query: z
    .object({
      fromDate: dateStringSchema.optional(),
      toDate: dateStringSchema.optional(),
      mealType: z.enum(MEAL_TYPES).optional(),
    })
    .refine(
      (q) => !q.fromDate || !q.toDate || q.fromDate <= q.toDate,
      { message: 'fromDate must be on or before toDate', path: ['fromDate'] }
    ),
};

export const listAttendanceSchema = {
  query: z
    .object({
      hostelId: objectIdSchema.optional(),
      messId: objectIdSchema.optional(),
      serviceDate: dateStringSchema.optional(),
      fromDate: dateStringSchema.optional(),
      toDate: dateStringSchema.optional(),
      mealType: z.enum(MEAL_TYPES).optional(),
      status: z.enum(MEAL_ATTENDANCE_STATUSES).optional(),
      studentId: objectIdSchema.optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(200).default(50),
    })
    .refine(
      (q) => !q.fromDate || !q.toDate || q.fromDate <= q.toDate,
      { message: 'fromDate must be on or before toDate', path: ['fromDate'] }
    ),
};

export const mealSummarySchema = {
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
