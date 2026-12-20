import mongoose from 'mongoose';
import { INVENTORY_CATEGORIES, INVENTORY_UNITS } from '../utils/constants.js';

const inventoryItemSchema = new mongoose.Schema(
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
    name: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    sku: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 30,
      default: '',
    },
    category: {
      type: String,
      enum: {
        values: INVENTORY_CATEGORIES,
        message: `Category must be one of: ${INVENTORY_CATEGORIES.join(', ')}`,
      },
      required: true,
    },
    unit: {
      type: String,
      enum: {
        values: INVENTORY_UNITS,
        message: `Unit must be one of: ${INVENTORY_UNITS.join(', ')}`,
      },
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Stock quantity cannot be negative'],
    },
    lowStockThreshold: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Low stock threshold cannot be negative'],
    },
    lastUnitCostPaise: {
      type: Number,
      default: 0,
      min: [0, 'Unit cost cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Unit cost must be an integer in minor units (paise)',
      },
    },
    lastRestockedAt: {
      type: Date,
      default: null,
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

inventoryItemSchema.virtual('isLowStock').get(function isLowStock() {
  return this.quantity <= this.lowStockThreshold;
});

inventoryItemSchema.index({ messId: 1, name: 1 }, { unique: true });
inventoryItemSchema.index({ messId: 1, category: 1 });

export const InventoryItem = mongoose.model('InventoryItem', inventoryItemSchema);
