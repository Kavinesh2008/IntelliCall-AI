import mongoose from 'mongoose';
import {
  BILLING_CYCLES,
  BILLING_CYCLE_LIST,
  ORGANIZATION_STATUS,
  ORGANIZATION_STATUS_LIST,
  SUBSCRIPTION_PLANS,
  SUBSCRIPTION_PLAN_LIST,
  SUBSCRIPTION_STATUS,
  SUBSCRIPTION_STATUS_LIST,
  WEEK_DAYS,
} from '../constants/organization.js';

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

const settingsSchema = new mongoose.Schema(
  {
    defaultTimezone: {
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
    callRecordingEnabled: {
      type: Boolean,
      default: false,
    },
    allowTeamLeaderRecordingAccess: {
      type: Boolean,
      default: false,
    },
    allowAgentRecordingPlayback: {
      type: Boolean,
      default: false,
    },
    recordingRetentionDays: {
      type: Number,
      default: 90,
      min: [1, 'Recording retention days must be at least 1'],
      max: [3650, 'Recording retention days cannot exceed 3650'],
    },
    allowAutoLeadAssignment: {
      type: Boolean,
      default: true,
    },
    defaultMaxLeadsPerTelecaller: {
      type: Number,
      default: 50,
      min: [1, 'Default max leads per telecaller must be at least 1'],
      max: [1000, 'Default max leads per telecaller cannot exceed 1000'],
    },
  },
  { _id: false }
);

const subscriptionSchema = new mongoose.Schema(
  {
    plan: {
      type: String,
      enum: SUBSCRIPTION_PLAN_LIST,
      default: SUBSCRIPTION_PLANS.TRIAL,
    },
    status: {
      type: String,
      enum: SUBSCRIPTION_STATUS_LIST,
      default: SUBSCRIPTION_STATUS.ACTIVE,
    },
    billingCycle: {
      type: String,
      enum: BILLING_CYCLE_LIST,
      default: BILLING_CYCLES.MONTHLY,
    },
    startsAt: {
      type: Date,
      default: Date.now,
    },
    endsAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const limitsSchema = new mongoose.Schema(
  {
    maxBranches: { type: Number, default: 5, min: 1 },
    maxEmployees: { type: Number, default: 50, min: 1 },
    maxTeams: { type: Number, default: 15, min: 1 },
    maxMonthlyCalls: { type: Number, default: 10000, min: 0 },
  },
  { _id: false }
);

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Organization name is required'],
      trim: true,
      minlength: [2, 'Organization name must be at least 2 characters'],
      maxlength: [150, 'Organization name cannot exceed 150 characters'],
    },
    code: {
      type: String,
      required: [true, 'Organization code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: [2, 'Organization code must be at least 2 characters'],
      maxlength: [30, 'Organization code cannot exceed 30 characters'],
      match: [
        /^[A-Z0-9_-]+$/,
        'Organization code may only contain uppercase letters, digits, hyphens, and underscores',
      ],
    },
    industry: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'GENERAL',
      maxlength: [80, 'Industry cannot exceed 80 characters'],
    },
    contactEmail: {
      type: String,
      required: [true, 'Contact email is required'],
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid contact email'],
    },
    contactPhone: {
      type: String,
      required: [true, 'Contact phone is required'],
      trim: true,
      minlength: [7, 'Contact phone must be at least 7 characters'],
      maxlength: [20, 'Contact phone cannot exceed 20 characters'],
    },
    website: {
      type: String,
      trim: true,
      default: null,
    },
    address: {
      type: addressSchema,
      default: () => ({}),
    },
    status: {
      type: String,
      enum: {
        values: ORGANIZATION_STATUS_LIST,
        message: 'Invalid organization status: {VALUE}',
      },
      default: ORGANIZATION_STATUS.ACTIVE,
      required: true,
    },
    settings: {
      type: settingsSchema,
      default: () => ({}),
    },
    subscription: {
      type: subscriptionSchema,
      default: () => ({}),
    },
    limits: {
      type: limitsSchema,
      default: () => ({}),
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

organizationSchema.index({ status: 1, industry: 1 });
organizationSchema.index({ name: 1 });
organizationSchema.index({ createdAt: -1 });

export const Organization = mongoose.model('Organization', organizationSchema);
