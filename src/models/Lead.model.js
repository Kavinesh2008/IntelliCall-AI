import mongoose from 'mongoose';
import {
  LEAD_PRIORITY,
  LEAD_PRIORITY_LIST,
  LEAD_SOURCE,
  LEAD_SOURCE_LIST,
  LEAD_STATUS,
  LEAD_STATUS_LIST,
} from '../constants/lead.js';

const leadNoteSchema = new mongoose.Schema(
  {
    content: { type: String, required: true, trim: true, maxlength: 2000 },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const leadStatusHistorySchema = new mongoose.Schema(
  {
    fromStatus: { type: String, enum: LEAD_STATUS_LIST, default: null },
    toStatus: { type: String, enum: LEAD_STATUS_LIST, required: true },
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

const leadTimelineSchema = new mongoose.Schema(
  {
    type: { type: String, required: true, trim: true, uppercase: true },
    summary: { type: String, required: true, trim: true, maxlength: 500 },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    metadata: { type: mongoose.Schema.Types.Mixed, default: null },
    occurredAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const leadSchema = new mongoose.Schema(
  {
    leadCode: {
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
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Lead title is required'],
      trim: true,
      minlength: [2, 'Lead title must be at least 2 characters'],
      maxlength: [160, 'Lead title cannot exceed 160 characters'],
    },
    source: {
      type: String,
      enum: LEAD_SOURCE_LIST,
      default: LEAD_SOURCE.MANUAL,
    },
    category: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'GENERAL',
      maxlength: 80,
    },
    priority: {
      type: String,
      enum: LEAD_PRIORITY_LIST,
      default: LEAD_PRIORITY.MEDIUM,
    },
    priorityScore: {
      type: Number,
      default: 50,
      min: 0,
      max: 100,
    },
    priorityExplanation: {
      type: String,
      trim: true,
      default: null,
    },
    status: {
      type: String,
      enum: LEAD_STATUS_LIST,
      default: LEAD_STATUS.NEW,
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    assignedTeamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
      index: true,
    },
    expectedValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    requiredSkills: {
      type: [{ type: String, trim: true, uppercase: true }],
      default: [],
    },
    preferredLanguage: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
    },
    notes: {
      type: [leadNoteSchema],
      default: [],
    },
    lastContactedAt: {
      type: Date,
      default: null,
    },
    nextFollowUpAt: {
      type: Date,
      default: null,
      index: true,
    },
    convertedAt: {
      type: Date,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    archivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    lostReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: null,
    },
    statusHistory: {
      type: [leadStatusHistorySchema],
      default: [],
    },
    timeline: {
      type: [leadTimelineSchema],
      default: [],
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

leadSchema.index({ organizationId: 1, leadCode: 1 }, { unique: true });
leadSchema.index({ organizationId: 1, branchId: 1, status: 1 });
leadSchema.index({ organizationId: 1, assignedTo: 1, status: 1 });
leadSchema.index({ organizationId: 1, branchId: 1, priority: 1, createdAt: -1 });
leadSchema.index({ organizationId: 1, nextFollowUpAt: 1 });

export const Lead = mongoose.model('Lead', leadSchema);
