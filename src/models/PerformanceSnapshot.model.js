import mongoose from 'mongoose';

const performanceSnapshotSchema = new mongoose.Schema(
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
      default: null,
    },
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    periodType: {
      type: String,
      enum: ['DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM'],
      required: true,
    },
    periodStart: {
      type: Date,
      required: true,
    },
    periodEnd: {
      type: Date,
      required: true,
    },
    includeSimulated: {
      type: Boolean,
      default: false,
    },
    metrics: {
      totalAssignedLeads: { type: Number, default: 0 },
      leadsContacted: { type: Number, default: 0 },
      interestedLeads: { type: Number, default: 0 },
      convertedLeads: { type: Number, default: 0 },
      lostLeads: { type: Number, default: 0 },
      totalCalls: { type: Number, default: 0 },
      answeredCalls: { type: Number, default: 0 },
      completedCalls: { type: Number, default: 0 },
      failedCalls: { type: Number, default: 0 },
      avgCallDurationSeconds: { type: Number, default: 0 },
      followUpsCompleted: { type: Number, default: 0 },
      overdueFollowUps: { type: Number, default: 0 },
      conversionRatePercent: { type: Number, default: 0 },
      followUpCompletionRatePercent: { type: Number, default: 0 },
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
  }
);

performanceSnapshotSchema.index(
  {
    organizationId: 1,
    userId: 1,
    periodType: 1,
    periodStart: 1,
    includeSimulated: 1,
  },
  { unique: true }
);

export const PerformanceSnapshot = mongoose.model(
  'PerformanceSnapshot',
  performanceSnapshotSchema
);
