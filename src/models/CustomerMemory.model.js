import mongoose from 'mongoose';

const memoryFactSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 500 },
    sourceType: {
      type: String,
      required: true,
      enum: ['CALL_ANALYSIS', 'CALL_NOTE', 'CUSTOMER_NOTE', 'FOLLOW_UP', 'MANUAL_CORRECTION'],
    },
    sourceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    recordedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const customerMemorySchema = new mongoose.Schema(
  {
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
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      unique: true,
    },
    lastInteractionAt: {
      type: Date,
      default: null,
    },
    recentSummaries: {
      type: [
        {
          callId: { type: mongoose.Schema.Types.ObjectId, ref: 'Call' },
          analysisId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'CallAnalysis',
          },
          summary: { type: String, required: true },
          sentiment: { type: String, default: null },
          occurredAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    requirements: { type: [memoryFactSchema], default: [] },
    preferences: { type: [memoryFactSchema], default: [] },
    objections: { type: [memoryFactSchema], default: [] },
    commitments: { type: [memoryFactSchema], default: [] },
    previousOutcomes: {
      type: [
        {
          callId: { type: mongoose.Schema.Types.ObjectId, ref: 'Call' },
          outcome: { type: String, required: true },
          notes: { type: String, default: null },
          occurredAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    pendingActions: {
      type: [
        {
          followUpId: { type: mongoose.Schema.Types.ObjectId, ref: 'FollowUp' },
          scheduledAt: { type: Date, required: true },
          priority: { type: String, default: 'MEDIUM' },
          notes: { type: String, default: null },
        },
      ],
      default: [],
    },
    corrections: {
      type: [
        {
          field: { type: String, required: true, trim: true },
          previousValue: { type: String, default: null },
          correctedValue: { type: String, required: true },
          reason: { type: String, default: null },
          correctedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
          },
          correctedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    lastSyncedAt: {
      type: Date,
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

customerMemorySchema.index({ organizationId: 1, branchId: 1, lastInteractionAt: -1 });

export const CustomerMemory = mongoose.model(
  'CustomerMemory',
  customerMemorySchema
);
