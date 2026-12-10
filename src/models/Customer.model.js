import mongoose from 'mongoose';
import {
  CUSTOMER_SOURCE,
  CUSTOMER_SOURCE_LIST,
  CUSTOMER_STATUS,
  CUSTOMER_STATUS_LIST,
  CUSTOMER_TYPE,
  CUSTOMER_TYPE_LIST,
  DUPLICATE_REVIEW_STATUS,
  DUPLICATE_REVIEW_STATUS_LIST,
} from '../constants/customer.js';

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

const preferencesSchema = new mongoose.Schema(
  {
    preferredLanguage: { type: String, trim: true, uppercase: true, default: null },
    preferredCallTime: { type: String, trim: true, default: null },
    preferredChannel: { type: String, trim: true, uppercase: true, default: 'PHONE' },
    doNotDisturb: { type: Boolean, default: false },
  },
  { _id: false }
);

const customerNoteSchema = new mongoose.Schema(
  {
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: [2000, 'Note cannot exceed 2000 characters'],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const statusHistorySchema = new mongoose.Schema(
  {
    fromStatus: { type: String, enum: CUSTOMER_STATUS_LIST, default: null },
    toStatus: { type: String, enum: CUSTOMER_STATUS_LIST, required: true },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reason: { type: String, trim: true, maxlength: 300, default: null },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const timelineEntrySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    occurredAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const customerSchema = new mongoose.Schema(
  {
    customerCode: {
      type: String,
      required: [true, 'Customer code is required'],
      uppercase: true,
      trim: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization ID is required'],
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: [true, 'Branch ID is required'],
      index: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      minlength: [2, 'Customer name must be at least 2 characters'],
      maxlength: [150, 'Customer name cannot exceed 150 characters'],
    },
    primaryPhone: {
      type: String,
      required: [true, 'Primary phone number is required'],
      trim: true,
      minlength: [7, 'Primary phone must be at least 7 characters'],
      maxlength: [20, 'Primary phone cannot exceed 20 characters'],
    },
    normalizedPhone: {
      type: String,
      required: true,
      trim: true,
    },
    alternatePhone: {
      type: String,
      trim: true,
      default: null,
    },
    normalizedAlternatePhone: {
      type: String,
      trim: true,
      default: null,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email'],
    },
    company: {
      type: String,
      trim: true,
      maxlength: [150, 'Company cannot exceed 150 characters'],
      default: null,
    },
    location: {
      type: String,
      trim: true,
      maxlength: [120, 'Location cannot exceed 120 characters'],
      default: null,
    },
    address: {
      type: addressSchema,
      default: () => ({}),
    },
    source: {
      type: String,
      enum: {
        values: CUSTOMER_SOURCE_LIST,
        message: 'Invalid customer source: {VALUE}',
      },
      default: CUSTOMER_SOURCE.MANUAL,
    },
    customerType: {
      type: String,
      enum: {
        values: CUSTOMER_TYPE_LIST,
        message: 'Invalid customer type: {VALUE}',
      },
      default: CUSTOMER_TYPE.INDIVIDUAL,
    },
    tags: {
      type: [{ type: String, trim: true, uppercase: true }],
      default: [],
    },
    preferences: {
      type: preferencesSchema,
      default: () => ({}),
    },
    notes: {
      type: [customerNoteSchema],
      default: [],
    },
    status: {
      type: String,
      enum: {
        values: CUSTOMER_STATUS_LIST,
        message: 'Invalid customer status: {VALUE}',
      },
      default: CUSTOMER_STATUS.ACTIVE,
      required: true,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
    potentialDuplicateOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
    },
    duplicateReviewStatus: {
      type: String,
      enum: DUPLICATE_REVIEW_STATUS_LIST,
      default: DUPLICATE_REVIEW_STATUS.NONE,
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

customerSchema.index({ organizationId: 1, customerCode: 1 }, { unique: true });
customerSchema.index({ organizationId: 1, normalizedPhone: 1 }, { unique: true });
customerSchema.index({ organizationId: 1, branchId: 1, status: 1 });
customerSchema.index({ organizationId: 1, branchId: 1, assignedTo: 1 });
customerSchema.index({ organizationId: 1, email: 1 });
customerSchema.index({ organizationId: 1, duplicateReviewStatus: 1 });
customerSchema.index({ organizationId: 1, createdAt: -1 });

export const Customer = mongoose.model('Customer', customerSchema);
