import mongoose from 'mongoose';

const mealHoursSchema = new mongoose.Schema(
  {
    breakfast: { type: String, trim: true, default: '07:30 - 09:30' },
    lunch: { type: String, trim: true, default: '12:30 - 14:30' },
    snacks: { type: String, trim: true, default: '17:00 - 18:00' },
    dinner: { type: String, trim: true, default: '19:30 - 21:30' },
  },
  { _id: false }
);

const messSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Mess name is required'],
      trim: true,
      unique: true,
      minlength: [2, 'Mess name must be at least 2 characters'],
      maxlength: [100, 'Mess name cannot exceed 100 characters'],
    },
    code: {
      type: String,
      required: [true, 'Mess code is required'],
      trim: true,
      uppercase: true,
      unique: true,
      minlength: [2, 'Mess code must be at least 2 characters'],
      maxlength: [10, 'Mess code cannot exceed 10 characters'],
      match: [/^[A-Z0-9_-]+$/, 'Mess code may only contain uppercase letters, numbers, underscores, and hyphens'],
    },
    hostelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hostel',
      required: [true, 'A mess must belong to a hostel'],
      unique: true,
    },
    capacity: {
      type: Number,
      required: [true, 'Mess seating capacity is required'],
      min: [1, 'Mess capacity must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Mess capacity must be a whole number',
      },
    },
    // Monetary values are stored in integer minor units (e.g., paise) to avoid floating-point drift.
    defaultMonthlyFeePaise: {
      type: Number,
      required: true,
      min: [0, 'Default monthly fee cannot be negative'],
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Default monthly fee must be an integer in minor units (paise)',
      },
    },
    defaultDailyMealRatePaise: {
      type: Number,
      required: true,
      min: [0, 'Default daily meal rate cannot be negative'],
      default: 12500,
      validate: {
        validator: Number.isInteger,
        message: 'Default daily meal rate must be an integer in minor units (paise)',
      },
    },
    annualDays: {
      type: Number,
      required: true,
      min: [1, 'Annual plan days must be at least 1'],
      default: 200,
      validate: {
        validator: Number.isInteger,
        message: 'Annual plan days must be a whole number',
      },
    },
    defaultAnnualFeePaise: {
      type: Number,
      required: true,
      min: [0, 'Default annual fee cannot be negative'],
      default: 2500000,
      validate: {
        validator: Number.isInteger,
        message: 'Default annual fee must be an integer in minor units (paise)',
      },
    },
    operatingHours: {
      type: mealHoursSchema,
      default: () => ({}),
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
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Mess = mongoose.model('Mess', messSchema);
