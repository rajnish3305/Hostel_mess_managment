import mongoose from 'mongoose';
import { STOCK_MOVEMENT_TYPES } from '../utils/constants.js';

const stockMovementSchema = new mongoose.Schema(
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
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InventoryItem',
      required: true,
      index: true,
    },
    movementType: {
      type: String,
      enum: STOCK_MOVEMENT_TYPES,
      required: true,
    },
    // Signed delta applied to InventoryItem.quantity (+ for stock_in, - for stock_out/wastage, signed for adjustment)
    quantityDelta: {
      type: Number,
      required: true,
    },
    balanceAfter: {
      type: Number,
      required: true,
      min: 0,
    },
    totalCostPaise: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Total cost must be an integer in minor units (paise)',
      },
    },
    supplier: {
      type: String,
      trim: true,
      maxlength: 150,
      default: '',
    },
    referenceNumber: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    movementDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'movementDate must use YYYY-MM-DD format'],
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    expenseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Expense',
      default: null,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

const blockMutation = function blockMutation(next) {
  next(new Error('StockMovement records are append-only and cannot be modified or deleted'));
};

stockMovementSchema.pre('updateOne', blockMutation);
stockMovementSchema.pre('updateMany', blockMutation);
stockMovementSchema.pre('findOneAndUpdate', blockMutation);
stockMovementSchema.pre('deleteOne', blockMutation);
stockMovementSchema.pre('deleteMany', blockMutation);

stockMovementSchema.index({ messId: 1, movementDate: -1 });

export const StockMovement = mongoose.model('StockMovement', stockMovementSchema);
