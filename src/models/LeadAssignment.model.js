import mongoose from 'mongoose';
import {
  ASSIGNMENT_MODE_LIST,
  DISTRIBUTION_STRATEGY_LIST,
} from '../constants/lead.js';

const leadAssignmentSchema = new mongoose.Schema(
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
    previousAssigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
    },
    mode: {
      type: String,
      enum: ASSIGNMENT_MODE_LIST,
      required: true,
    },
    strategy: {
      type: String,
      enum: DISTRIBUTION_STRATEGY_LIST,
      default: null,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: null,
    },
    explanation: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    assignedAt: {
      type: Date,
      default: Date.now,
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

leadAssignmentSchema.index({ leadId: 1, assignedAt: -1 });
leadAssignmentSchema.index({ organizationId: 1, assignedTo: 1, assignedAt: -1 });

export const LeadAssignment = mongoose.model(
  'LeadAssignment',
  leadAssignmentSchema
);
