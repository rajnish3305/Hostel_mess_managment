import mongoose from 'mongoose';

const billSchema = new mongoose.Schema(
  {
    billNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    hostelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hostel',
      required: true,
      index: true,
    },
    messId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mess',
      required: true,
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudentProfile',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    billingMonth: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}$/, 'billingMonth must use YYYY-MM format'],
      index: true,
    },
    billingMode: {
      type: String,
      enum: ['annual_plan', 'monthly_fixed', 'meal_based', 'custom'],
      required: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    mealCount: {
      type: Number,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: 'mealCount must be an integer' },
    },
    rateAppliedPaise: {
      type: Number,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: 'rateAppliedPaise must be an integer' },
    },
    baseAmountPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isInteger, message: 'baseAmountPaise must be an integer' },
    },
    discountPaise: {
      type: Number,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: 'discountPaise must be an integer' },
    },
    lateFeePaise: {
      type: Number,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: 'lateFeePaise must be an integer' },
    },
    totalAmountPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isInteger, message: 'totalAmountPaise must be an integer' },
    },
    paidAmountPaise: {
      type: Number,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: 'paidAmountPaise must be an integer' },
    },
    dueDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'dueDate must use YYYY-MM-DD format'],
    },
    status: {
      type: String,
      enum: ['unpaid', 'partial', 'paid', 'voided'],
      default: 'unpaid',
      index: true,
    },
    voidReason: { type: String, trim: true, maxlength: 300, default: '' },
    voidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    voidedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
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

billSchema.virtual('remainingPaise').get(function remainingPaise() {
  if (this.status === 'voided') return 0;
  return Math.max(0, this.totalAmountPaise - this.paidAmountPaise);
});

billSchema.index(
  { studentId: 1, billingMonth: 1, billingMode: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $ne: 'voided' },
      billingMode: { $in: ['annual_plan', 'monthly_fixed', 'meal_based'] },
    },
  }
);
billSchema.index({ hostelId: 1, billingMonth: 1, status: 1 });

export const Bill = mongoose.model('Bill', billSchema);
