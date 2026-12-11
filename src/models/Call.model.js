import mongoose from 'mongoose';
import {
  CALL_CATEGORY,
  CALL_CATEGORY_LIST,
  CALL_DIRECTION,
  CALL_DIRECTION_LIST,
  CALL_OUTCOME_LIST,
  CALL_STATUS,
  CALL_STATUS_LIST,
  TELEPHONY_PROVIDER_LIST,
} from '../constants/call.js';

const webhookEventLogSchema = new mongoose.Schema(
  {
    eventKey: { type: String, required: true },
    status: { type: String, enum: CALL_STATUS_LIST, required: true },
    receivedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const callSchema = new mongoose.Schema(
  {
    callCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: true,
      index: true,
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true,
    },
    callerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    calleeUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    callerExtension: {
      type: String,
      trim: true,
      default: null,
    },
    calleeExtension: {
      type: String,
      trim: true,
      default: null,
    },
    direction: {
      type: String,
      enum: CALL_DIRECTION_LIST,
      default: CALL_DIRECTION.OUTBOUND,
      required: true,
    },
    callCategory: {
      type: String,
      enum: CALL_CATEGORY_LIST,
      default: CALL_CATEGORY.MOCK,
      required: true,
      index: true,
    },
    provider: {
      type: String,
      enum: TELEPHONY_PROVIDER_LIST,
      required: true,
    },
    isSimulated: {
      type: Boolean,
      required: true,
      default: false,
      index: true,
    },
    providerCallSid: {
      type: String,
      trim: true,
      default: undefined,
    },
    callerNumber: {
      type: String,
      trim: true,
      required: true,
    },
    customerNumber: {
      type: String,
      trim: true,
      required: true,
    },
    status: {
      type: String,
      enum: CALL_STATUS_LIST,
      default: CALL_STATUS.INITIATED,
      required: true,
    },
    outcome: {
      type: String,
      enum: CALL_OUTCOME_LIST,
      default: null,
    },
    outcomeSubmittedAt: {
      type: Date,
      default: null,
    },
    failureReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: null,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    answeredAt: {
      type: Date,
      default: null,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    durationSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    recordingEnabled: {
      type: Boolean,
      default: false,
    },
    recordingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CallRecording',
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: null,
    },
    customerResponseSummary: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },
    webhookEvents: {
      type: [webhookEventLogSchema],
      default: [],
    },
    createdBy: {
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

callSchema.index({ organizationId: 1, callCode: 1 }, { unique: true });
callSchema.index(
  { providerCallSid: 1 },
  {
    unique: true,
    partialFilterExpression: { providerCallSid: { $type: 'string' } },
  }
);
callSchema.index({ organizationId: 1, branchId: 1, createdAt: -1 });
callSchema.index({ organizationId: 1, callerId: 1, status: 1 });
callSchema.index({ organizationId: 1, customerId: 1, createdAt: -1 });
callSchema.index({ organizationId: 1, leadId: 1, createdAt: -1 });

export const Call = mongoose.model('Call', callSchema);
