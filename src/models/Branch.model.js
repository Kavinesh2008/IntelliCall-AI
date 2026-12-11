import mongoose from 'mongoose';
import { BRANCH_STATUS, BRANCH_STATUS_LIST } from '../constants/branch.js';
import { WEEK_DAYS } from '../constants/organization.js';

const addressSchema = new mongoose.Schema(
  {
    street: { type: String, trim: true, default: null },
    city: { type: String, trim: true, default: null },
    state: { type: String, trim: true, default: null },
    country: { type: String, trim: true, default: null },
    postalCode: { type: String, trim: true, default: null },
  },
  { _id: false }
);

const workingHoursSchema = new mongoose.Schema(
  {
    start: {
      type: String,
      trim: true,
      default: '09:00',
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Working hours start must be HH:mm'],
    },
    end: {
      type: String,
      trim: true,
      default: '18:00',
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Working hours end must be HH:mm'],
    },
  },
  { _id: false }
);

const branchSettingsSchema = new mongoose.Schema(
  {
    callRecordingEnabled: {
      type: Boolean,
      default: false,
    },
    allowAutoLeadAssignment: {
      type: Boolean,
      default: true,
    },
    maxLeadsPerTelecaller: {
      type: Number,
      default: 50,
      min: [1, 'Max leads per telecaller must be at least 1'],
      max: [1000, 'Max leads per telecaller cannot exceed 1000'],
    },
  },
  { _id: false }
);

const branchSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization ID is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Branch name is required'],
      trim: true,
      minlength: [2, 'Branch name must be at least 2 characters'],
      maxlength: [120, 'Branch name cannot exceed 120 characters'],
    },
    code: {
      type: String,
      required: [true, 'Branch code is required'],
      uppercase: true,
      trim: true,
      minlength: [2, 'Branch code must be at least 2 characters'],
      maxlength: [30, 'Branch code cannot exceed 30 characters'],
      match: [
        /^[A-Z0-9_-]+$/,
        'Branch code may only contain uppercase letters, digits, hyphens, and underscores',
      ],
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid branch email'],
    },
    phone: {
      type: String,
      required: [true, 'Branch phone number is required'],
      trim: true,
      minlength: [7, 'Branch phone must be at least 7 characters'],
      maxlength: [20, 'Branch phone cannot exceed 20 characters'],
    },
    address: {
      type: addressSchema,
      default: () => ({}),
    },
    managerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    timezone: {
      type: String,
      trim: true,
      default: 'Asia/Kolkata',
    },
    workingDays: {
      type: [{ type: String, enum: WEEK_DAYS }],
      default: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
    },
    workingHours: {
      type: workingHoursSchema,
      default: () => ({}),
    },
    settings: {
      type: branchSettingsSchema,
      default: () => ({}),
    },
    status: {
      type: String,
      enum: {
        values: BRANCH_STATUS_LIST,
        message: 'Invalid branch status: {VALUE}',
      },
      default: BRANCH_STATUS.ACTIVE,
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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
    toObject: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

branchSchema.index({ organizationId: 1, code: 1 }, { unique: true });
branchSchema.index({ organizationId: 1, status: 1 });
branchSchema.index({ organizationId: 1, managerId: 1 });
branchSchema.index({ organizationId: 1, name: 1 });

export const Branch = mongoose.model('Branch', branchSchema);
