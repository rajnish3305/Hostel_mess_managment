import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { ROLES, ROLE_VALUES } from '../utils/constants.js';

const SALT_ROUNDS = 12;

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      unique: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: ROLE_VALUES,
        message: `Role must be one of: ${ROLE_VALUES.join(', ')}`,
      },
      required: [true, 'User role is required'],
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [20, 'Phone number cannot exceed 20 characters'],
      default: '',
    },
    hostelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hostel',
      default: null,
      index: true,
    },
    messId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mess',
      default: null,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    // Incremented on logout or password change to revoke previously issued JWTs immediately.
    tokenVersion: {
      type: Number,
      default: 0,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.passwordHash;
        delete ret.tokenVersion;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Enforce role-to-scope invariants at the schema layer.
userSchema.pre('validate', function enforceRoleScope(next) {
  if (this.role === ROLES.CENTRAL_ADMIN) {
    if (this.hostelId || this.messId) {
      return next(
        new Error('Central admin cannot be restricted to a specific hostel or mess')
      );
    }
  } else if (this.role === ROLES.HOSTEL_ADMIN) {
    if (!this.hostelId) {
      return next(new Error('Hostel admin must be assigned to a hostel'));
    }
  } else if (this.role === ROLES.MESS_MANAGER) {
    if (!this.hostelId || !this.messId) {
      return next(
        new Error('Mess manager must be assigned to both a hostel and a mess')
      );
    }
  } else if (this.role === ROLES.STUDENT) {
    if (!this.hostelId || !this.messId) {
      return next(
        new Error('Student must be assigned to both a hostel and a mess')
      );
    }
  }

  return next();
});

userSchema.methods.comparePassword = function comparePassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

userSchema.statics.hashPassword = function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
};

export const User = mongoose.model('User', userSchema);
