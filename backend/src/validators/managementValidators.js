import { z } from 'zod';
import {
  DIETARY_PREFERENCES,
  HOSTEL_TYPES,
  ROLES,
  STUDENT_STATUSES,
} from '../utils/constants.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
export const objectIdSchema = z
  .string()
  .trim()
  .regex(objectIdRegex, 'Invalid identifier format');

const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(2)
  .max(10)
  .regex(/^[A-Z0-9_-]+$/, 'Code may only contain uppercase letters, numbers, underscores, and hyphens');

const operatingHoursSchema = z
  .object({
    breakfast: z.string().trim().min(1).max(40).optional(),
    lunch: z.string().trim().min(1).max(40).optional(),
    snacks: z.string().trim().min(1).max(40).optional(),
    dinner: z.string().trim().min(1).max(40).optional(),
  })
  .optional();

// --- Hostel & Mess ---
export const createHostelWithMessSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(100),
    code: codeSchema,
    type: z.enum(HOSTEL_TYPES).default('coed'),
    capacity: z.coerce.number().int().min(1),
    address: z.string().trim().max(250).optional().default(''),
    contactPhone: z.string().trim().max(20).optional().default(''),
    wardenName: z.string().trim().max(100).optional().default(''),
    currency: z.string().trim().toUpperCase().length(3).optional().default('INR'),
    mess: z.object({
      name: z.string().trim().min(2).max(100),
      code: codeSchema,
      capacity: z.coerce.number().int().min(1),
      defaultMonthlyFeePaise: z.coerce.number().int().min(0).default(0),
      defaultDailyMealRatePaise: z.coerce.number().int().min(0).default(12500),
      annualDays: z.coerce.number().int().min(1).default(200),
      defaultAnnualFeePaise: z.coerce.number().int().min(0).default(2500000),
      operatingHours: operatingHoursSchema,
    }),
  }),
};

export const updateHostelSchema = {
  params: z.object({ hostelId: objectIdSchema }),
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      type: z.enum(HOSTEL_TYPES).optional(),
      capacity: z.coerce.number().int().min(1).optional(),
      address: z.string().trim().max(250).optional(),
      contactPhone: z.string().trim().max(20).optional(),
      wardenName: z.string().trim().max(100).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const hostelIdParamSchema = {
  params: z.object({ hostelId: objectIdSchema }),
};

export const messIdParamSchema = {
  params: z.object({ messId: objectIdSchema }),
};

export const updateMessSchema = {
  params: z.object({ messId: objectIdSchema }),
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      capacity: z.coerce.number().int().min(1).optional(),
      defaultMonthlyFeePaise: z.coerce.number().int().min(0).optional(),
      defaultDailyMealRatePaise: z.coerce.number().int().min(0).optional(),
      annualDays: z.coerce.number().int().min(1).optional(),
      defaultAnnualFeePaise: z.coerce.number().int().min(0).optional(),
      operatingHours: operatingHoursSchema,
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

// --- Staff Users ---
export const createStaffSchema = {
  body: z
    .object({
      fullName: z.string().trim().min(2).max(100),
      email: z.string().trim().email().toLowerCase(),
      password: z.string().min(8).max(128),
      role: z.enum([ROLES.HOSTEL_ADMIN, ROLES.MESS_MANAGER]),
      phone: z.string().trim().max(20).optional().default(''),
      hostelId: objectIdSchema,
      messId: objectIdSchema.optional().nullable(),
    })
    .refine(
      (data) => data.role !== ROLES.MESS_MANAGER || Boolean(data.messId),
      {
        message: 'messId is required when creating a mess_manager',
        path: ['messId'],
      }
    ),
};

export const listUsersSchema = {
  query: z.object({
    role: z.enum([ROLES.CENTRAL_ADMIN, ROLES.HOSTEL_ADMIN, ROLES.MESS_MANAGER, ROLES.STUDENT]).optional(),
    hostelId: objectIdSchema.optional(),
    messId: objectIdSchema.optional(),
    isActive: z.enum(['true', 'false']).optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(500).default(25),
  }),
};

export const userIdParamSchema = {
  params: z.object({ userId: objectIdSchema }),
};

export const updateStaffStatusSchema = {
  params: z.object({ userId: objectIdSchema }),
  body: z.object({
    isActive: z.boolean(),
  }),
};

// --- Students ---
export const createStudentSchema = {
  body: z.object({
    fullName: z.string().trim().min(2).max(100),
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(8).max(128),
    phone: z.string().trim().max(20).optional().default(''),
    rollNumber: z.string().trim().toUpperCase().min(2).max(30),
    hostelId: objectIdSchema,
    messId: objectIdSchema,
    roomNumber: z.string().trim().min(1).max(20),
    department: z.string().trim().max(100).optional().default(''),
    yearOfStudy: z.coerce.number().int().min(1).max(6).default(1),
    guardianName: z.string().trim().max(100).optional().default(''),
    guardianPhone: z.string().trim().max(20).optional().default(''),
    dietaryPreference: z.enum(DIETARY_PREFERENCES).default('veg'),
    admissionDate: z.coerce.date().optional(),
  }),
};

export const listStudentsSchema = {
  query: z.object({
    hostelId: objectIdSchema.optional(),
    messId: objectIdSchema.optional(),
    status: z.enum(STUDENT_STATUSES).optional(),
    dietaryPreference: z.enum(DIETARY_PREFERENCES).optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(500).default(25),
  }),
};

export const studentIdParamSchema = {
  params: z.object({ studentId: objectIdSchema }),
};

export const updateStudentSchema = {
  params: z.object({ studentId: objectIdSchema }),
  body: z
    .object({
      fullName: z.string().trim().min(2).max(100).optional(),
      phone: z.string().trim().max(20).optional(),
      roomNumber: z.string().trim().min(1).max(20).optional(),
      department: z.string().trim().max(100).optional(),
      yearOfStudy: z.coerce.number().int().min(1).max(6).optional(),
      guardianName: z.string().trim().max(100).optional(),
      guardianPhone: z.string().trim().max(20).optional(),
      dietaryPreference: z.enum(DIETARY_PREFERENCES).optional(),
      status: z.enum(['active', 'inactive', 'graduated']).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const transferStudentSchema = {
  params: z.object({ studentId: objectIdSchema }),
  body: z.object({
    targetHostelId: objectIdSchema,
    targetMessId: objectIdSchema,
    targetRoomNumber: z.string().trim().min(1).max(20),
    reason: z.string().trim().min(3).max(300),
  }),
};
