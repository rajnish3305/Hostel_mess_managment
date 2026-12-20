import mongoose from 'mongoose';

const ledgerEntrySchema = new mongoose.Schema(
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
    entryType: {
      type: String,
      enum: [
        'bill_charge',
        'bill_void',
        'payment',
        'payment_reversal',
        'debit_adjustment',
        'credit_adjustment',
      ],
      required: true,
      index: true,
    },
    // debit increases student dues (+amountPaise); credit decreases dues (-amountPaise).
    direction: {
      type: String,
      enum: ['debit', 'credit'],
      required: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: [1, 'Ledger amount must be positive'],
      validate: { validator: Number.isInteger, message: 'amountPaise must be an integer' },
    },
    signedDeltaPaise: {
      type: Number,
      required: true,
      validate: { validator: Number.isInteger, message: 'signedDeltaPaise must be an integer' },
    },
    balanceAfterPaise: {
      type: Number,
      required: true,
      validate: { validator: Number.isInteger, message: 'balanceAfterPaise must be an integer' },
    },
    referenceType: {
      type: String,
      enum: ['Bill', 'Payment', 'ManualAdjustment'],
      required: true,
    },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      index: true,
    },
    entryDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'entryDate must use YYYY-MM-DD format'],
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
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
  next(new Error('LedgerEntry records are immutable and cannot be modified or deleted'));
};

ledgerEntrySchema.pre('updateOne', blockMutation);
ledgerEntrySchema.pre('updateMany', blockMutation);
ledgerEntrySchema.pre('findOneAndUpdate', blockMutation);
ledgerEntrySchema.pre('findOneAndDelete', blockMutation);
ledgerEntrySchema.pre('deleteOne', blockMutation);
ledgerEntrySchema.pre('deleteMany', blockMutation);

ledgerEntrySchema.index({ studentId: 1, createdAt: 1 });
ledgerEntrySchema.index({ hostelId: 1, entryDate: -1 });

export const LedgerEntry = mongoose.model('LedgerEntry', ledgerEntrySchema);
