import mongoose from 'mongoose';
import { HOSTEL_TYPES } from '../utils/constants.js';

const hostelSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Hostel name is required'],
      trim: true,
      unique: true,
      minlength: [2, 'Hostel name must be at least 2 characters'],
      maxlength: [100, 'Hostel name cannot exceed 100 characters'],
    },
    code: {
      type: String,
      required: [true, 'Hostel code is required'],
      trim: true,
      uppercase: true,
      unique: true,
      minlength: [2, 'Hostel code must be at least 2 characters'],
      maxlength: [10, 'Hostel code cannot exceed 10 characters'],
      match: [/^[A-Z0-9_-]+$/, 'Hostel code may only contain uppercase letters, numbers, underscores, and hyphens'],
    },
    type: {
      type: String,
      enum: {
        values: HOSTEL_TYPES,
        message: 'Hostel type must be boys, girls, or coed',
      },
      default: 'coed',
    },
    capacity: {
      type: Number,
      required: [true, 'Hostel capacity is required'],
      min: [1, 'Hostel capacity must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Hostel capacity must be a whole number',
      },
    },
    address: {
      type: String,
      trim: true,
      maxlength: [250, 'Address cannot exceed 250 characters'],
      default: '',
    },
    contactPhone: {
      type: String,
      trim: true,
      maxlength: [20, 'Contact phone cannot exceed 20 characters'],
      default: '',
    },
    wardenName: {
      type: String,
      trim: true,
      maxlength: [100, 'Warden name cannot exceed 100 characters'],
      default: '',
    },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      minlength: 3,
      maxlength: 3,
      default: 'INR',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

hostelSchema.virtual('mess', {
  ref: 'Mess',
  localField: '_id',
  foreignField: 'hostelId',
  justOne: true,
});

export const Hostel = mongoose.model('Hostel', hostelSchema);
