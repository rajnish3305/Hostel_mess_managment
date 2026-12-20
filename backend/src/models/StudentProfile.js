import mongoose from 'mongoose';
import { DIETARY_PREFERENCES, STUDENT_STATUSES } from '../utils/constants.js';

const studentProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User account reference is required'],
      unique: true,
    },
    rollNumber: {
      type: String,
      required: [true, 'Roll number is required'],
      trim: true,
      uppercase: true,
      unique: true,
      minlength: [2, 'Roll number must be at least 2 characters'],
      maxlength: [30, 'Roll number cannot exceed 30 characters'],
    },
    hostelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hostel',
      required: [true, 'Student must be assigned to a hostel'],
      index: true,
    },
    messId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mess',
      required: [true, 'Student must be assigned to a mess'],
      index: true,
    },
    roomNumber: {
      type: String,
      required: [true, 'Room number is required'],
      trim: true,
      maxlength: [20, 'Room number cannot exceed 20 characters'],
    },
    department: {
      type: String,
      trim: true,
      maxlength: [100, 'Department cannot exceed 100 characters'],
      default: '',
    },
    yearOfStudy: {
      type: Number,
      min: [1, 'Year of study must be between 1 and 6'],
      max: [6, 'Year of study must be between 1 and 6'],
      default: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Year of study must be a whole number',
      },
    },
    guardianName: {
      type: String,
      trim: true,
      maxlength: [100, 'Guardian name cannot exceed 100 characters'],
      default: '',
    },
    guardianPhone: {
      type: String,
      trim: true,
      maxlength: [20, 'Guardian phone cannot exceed 20 characters'],
      default: '',
    },
    dietaryPreference: {
      type: String,
      enum: {
        values: DIETARY_PREFERENCES,
        message: `Dietary preference must be one of: ${DIETARY_PREFERENCES.join(', ')}`,
      },
      default: 'veg',
    },
    admissionDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      enum: {
        values: STUDENT_STATUSES,
        message: `Status must be one of: ${STUDENT_STATUSES.join(', ')}`,
      },
      default: 'active',
    },
    // Cached balance snapshot in integer paise synced from immutable ledger entries (Stage 7).
    // Positive = outstanding dues owed by student; negative = advance credit.
    currentBalancePaise: {
      type: Number,
      required: true,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Balance must be an integer in minor units (paise)',
      },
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

studentProfileSchema.index({ hostelId: 1, status: 1 });
studentProfileSchema.index({ messId: 1, status: 1 });
studentProfileSchema.index({ hostelId: 1, roomNumber: 1 });

export const StudentProfile = mongoose.model('StudentProfile', studentProfileSchema);
