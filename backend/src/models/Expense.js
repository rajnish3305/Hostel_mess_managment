import mongoose from 'mongoose';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '../utils/constants.js';

const expenseSchema = new mongoose.Schema(
  {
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
    title: {
      type: String,
      required: [true, 'Expense title is required'],
      trim: true,
      minlength: 2,
      maxlength: 150,
    },
    category: {
      type: String,
      enum: {
        values: EXPENSE_CATEGORIES,
        message: `Category must be one of: ${EXPENSE_CATEGORIES.join(', ')}`,
      },
      required: true,
      index: true,
    },
    // Stored in integer minor units (paise) for exact financial accuracy.
    amountPaise: {
      type: Number,
      required: [true, 'Expense amount is required'],
      min: [1, 'Expense amount must be greater than zero'],
      validate: {
        validator: Number.isInteger,
        message: 'Amount must be an integer in minor units (paise)',
      },
    },
    expenseDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'expenseDate must use YYYY-MM-DD format'],
      index: true,
    },
    vendor: {
      type: String,
      trim: true,
      maxlength: 150,
      default: '',
    },
    invoiceNumber: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'bank_transfer',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    inventoryItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InventoryItem',
      default: null,
    },
    status: {
      type: String,
      enum: ['recorded', 'voided'],
      default: 'recorded',
      index: true,
    },
    voidReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    voidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    voidedAt: {
      type: Date,
      default: null,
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

expenseSchema.index({ hostelId: 1, expenseDate: -1, status: 1 });
expenseSchema.index({ messId: 1, category: 1, expenseDate: -1 });

export const Expense = mongoose.model('Expense', expenseSchema);
