import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import {
  ACCOUNT_STATUS,
  ACCOUNT_STATUS_LIST,
} from '../constants/accountStatus.js';
import { WORK_STATUS, WORK_STATUS_LIST } from '../constants/employee.js';
import { ROLE_LIST, ROLES } from '../constants/roles.js';

const BCRYPT_SALT_ROUNDS = 12;

const sanitizeTransform = (_doc, ret) => {
  delete ret.passwordHash;
  delete ret.resetPasswordTokenHash;
  delete ret.resetPasswordExpiresAt;
  delete ret.invitationTokenHash;
  delete ret.invitationExpiresAt;
  delete ret.refreshTokenHash;
  delete ret.refreshTokenExpiresAt;
  delete ret.__v;
  return ret;
};

const userSchema = new mongoose.Schema(
  {
    employeeId: {
      type: String,
      trim: true,
      uppercase: true,
      default: undefined,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [80, 'Full name cannot exceed 80 characters'],
    },
    username: {
      type: String,
      trim: true,
      lowercase: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [30, 'Username cannot exceed 30 characters'],
      match: [/^[a-zA-Z0-9_.]+$/, 'Username may only contain letters, numbers, underscores, and periods'],
      default: undefined,
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: false,
      default: null,
      select: false,
    },
    phone: {
      type: String,
      trim: true,
      default: null,
    },
    role: {
      type: String,
      enum: {
        values: ROLE_LIST,
        message: 'Invalid user role: {VALUE}',
      },
      default: ROLES.EMPLOYEE,
      required: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      default: null,
      index: true,
    },
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
      index: true,
    },
    designation: {
      type: String,
      trim: true,
      default: null,
    },
    extensionNumber: {
      type: String,
      trim: true,
      default: null,
    },
    extensionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Extension',
      default: null,
    },
    joiningDate: {
      type: Date,
      default: Date.now,
    },
    workStatus: {
      type: String,
      enum: {
        values: WORK_STATUS_LIST,
        message: 'Invalid work status: {VALUE}',
      },
      default: WORK_STATUS.AVAILABLE,
    },
    isAvailableForLeads: {
      type: Boolean,
      default: true,
    },
    canMakeCalls: {
      type: Boolean,
      default: false,
    },
    isDemoAccount: {
      type: Boolean,
      default: false,
      index: true,
    },
    maxLeadCapacity: {
      type: Number,
      default: 50,
      min: [1, 'Max lead capacity must be at least 1'],
      max: [1000, 'Max lead capacity cannot exceed 1000'],
    },
    activeLeadCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    skills: {
      type: [{ type: String, trim: true, uppercase: true }],
      default: [],
    },
    languages: {
      type: [{ type: String, trim: true, uppercase: true }],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: {
        values: ACCOUNT_STATUS_LIST,
        message: 'Invalid account status: {VALUE}',
      },
      default: ACCOUNT_STATUS.ACTIVE,
      required: true,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    invitationStatus: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'EXPIRED'],
      default: 'ACCEPTED',
      index: true,
    },
    invitationTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    invitationExpiresAt: {
      type: Date,
      select: false,
      default: null,
    },
    invitationSentAt: {
      type: Date,
      default: null,
    },
    invitationAcceptedAt: {
      type: Date,
      default: null,
    },
    refreshTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    refreshTokenExpiresAt: {
      type: Date,
      select: false,
      default: null,
    },
    resetPasswordTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    resetPasswordExpiresAt: {
      type: Date,
      select: false,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: sanitizeTransform },
    toObject: { transform: sanitizeTransform },
  }
);

userSchema.index(
  { organizationId: 1, role: 1 },
  {
    unique: true,
    partialFilterExpression: {
      role: ROLES.SUPER_ADMIN,
      organizationId: { $type: 'objectId' },
    },
  }
);
userSchema.index(
  { username: 1 },
  {
    unique: true,
    partialFilterExpression: { username: { $type: 'string' } },
  }
);
userSchema.index(
  { organizationId: 1, employeeId: 1 },
  {
    unique: true,
    partialFilterExpression: { employeeId: { $type: 'string' } },
  }
);
userSchema.index({ organizationId: 1, branchId: 1, role: 1 });
userSchema.index({ organizationId: 1, teamId: 1 });
userSchema.index({ organizationId: 1, status: 1 });

userSchema.statics.hashPassword = async (plainPassword) => {
  return bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
};

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

export const User = mongoose.model('User', userSchema);
