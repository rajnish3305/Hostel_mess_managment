import mongoose from 'mongoose';
import {
  DAYS_OF_WEEK,
  DIETARY_PREFERENCES,
  MEAL_TYPES,
} from '../utils/constants.js';

const weeklyMenuSchema = new mongoose.Schema(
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
    dayOfWeek: {
      type: String,
      enum: {
        values: DAYS_OF_WEEK,
        message: `dayOfWeek must be one of: ${DAYS_OF_WEEK.join(', ')}`,
      },
      required: true,
    },
    mealType: {
      type: String,
      enum: {
        values: MEAL_TYPES,
        message: `mealType must be one of: ${MEAL_TYPES.join(', ')}`,
      },
      required: true,
    },
    items: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one menu item is required',
      },
    },
    dietaryTags: {
      type: [String],
      enum: DIETARY_PREFERENCES,
      default: ['veg'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [300, 'Notes cannot exceed 300 characters'],
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    updatedBy: {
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

weeklyMenuSchema.index(
  { messId: 1, dayOfWeek: 1, mealType: 1 },
  { unique: true }
);

export const WeeklyMenu = mongoose.model('WeeklyMenu', weeklyMenuSchema);
