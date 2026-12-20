import mongoose from 'mongoose';
import {
  MEAL_ATTENDANCE_STATUSES,
  MEAL_TYPES,
} from '../utils/constants.js';

const mealAttendanceSchema = new mongoose.Schema(
  {
    hostelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hostel',
      required: [true, 'Hostel reference is required'],
      index: true,
    },
    messId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mess',
      required: [true, 'Mess reference is required'],
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudentProfile',
      required: [true, 'Student profile reference is required'],
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    // Canonical calendar date string (YYYY-MM-DD) to avoid UTC/local timezone shifts.
    serviceDate: {
      type: String,
      required: [true, 'Service date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'serviceDate must use YYYY-MM-DD format'],
      index: true,
    },
    mealType: {
      type: String,
      enum: {
        values: MEAL_TYPES,
        message: `mealType must be one of: ${MEAL_TYPES.join(', ')}`,
      },
      required: true,
    },
    status: {
      type: String,
      enum: {
        values: MEAL_ATTENDANCE_STATUSES,
        message: `status must be one of: ${MEAL_ATTENDANCE_STATUSES.join(', ')}`,
      },
      required: true,
    },
    source: {
      type: String,
      enum: ['staff', 'student_self_service'],
      default: 'staff',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [200, 'Notes cannot exceed 200 characters'],
      default: '',
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

mealAttendanceSchema.index(
  { messId: 1, studentId: 1, serviceDate: 1, mealType: 1 },
  { unique: true }
);
mealAttendanceSchema.index({ hostelId: 1, serviceDate: 1, mealType: 1, status: 1 });
mealAttendanceSchema.index({ studentId: 1, serviceDate: -1 });

export const MealAttendance = mongoose.model(
  'MealAttendance',
  mealAttendanceSchema
);
