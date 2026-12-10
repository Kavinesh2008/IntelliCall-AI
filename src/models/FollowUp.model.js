import mongoose from 'mongoose';
import { CALL_OUTCOME_LIST } from '../constants/call.js';
import {
  FOLLOWUP_PRIORITY,
  FOLLOWUP_PRIORITY_LIST,
  FOLLOWUP_STATUS,
  FOLLOWUP_STATUS_LIST,
} from '../constants/followUp.js';

const followUpSchema = new mongoose.Schema(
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
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    callId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Call',
      default: null,
      index: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    scheduledAt: {
      type: Date,
      required: true,
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    priority: {
      type: String,
      enum: FOLLOWUP_PRIORITY_LIST,
      default: FOLLOWUP_PRIORITY.MEDIUM,
    },
    status: {
      type: String,
      enum: FOLLOWUP_STATUS_LIST,
      default: FOLLOWUP_STATUS.PENDING,
      required: true,
    },
    outcome: {
      type: String,
      enum: CALL_OUTCOME_LIST,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: null,
    },
    completionNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: null,
    },
    reminderSentAt: {
      type: Date,
      default: null,
    },
    escalatedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    escalatedAt: {
      type: Date,
      default: null,
    },
    dedupeKey: {
      type: String,
      trim: true,
      default: undefined,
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

followUpSchema.index(
  { dedupeKey: 1 },
  {
    unique: true,
    partialFilterExpression: { dedupeKey: { $type: 'string' } },
  }
);
followUpSchema.index({ organizationId: 1, assignedTo: 1, status: 1, scheduledAt: 1 });
followUpSchema.index({ organizationId: 1, branchId: 1, status: 1, scheduledAt: 1 });
followUpSchema.index({ organizationId: 1, leadId: 1, scheduledAt: -1 });
followUpSchema.index({ organizationId: 1, customerId: 1, scheduledAt: -1 });

export const FollowUp = mongoose.model('FollowUp', followUpSchema);
