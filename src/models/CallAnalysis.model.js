import mongoose from 'mongoose';
import { CALL_OUTCOME_LIST } from '../constants/call.js';
import {
  ANALYSIS_STATUS,
  ANALYSIS_STATUS_LIST,
  SENTIMENT_LIST,
} from '../constants/conversation.js';

const callAnalysisSchema = new mongoose.Schema(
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
    callId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Call',
      required: true,
      unique: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true,
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: ANALYSIS_STATUS_LIST,
      default: ANALYSIS_STATUS.PENDING,
      required: true,
    },
    provider: {
      type: String,
      trim: true,
      default: null,
    },
    isSimulatedSource: {
      type: Boolean,
      default: false,
    },
    transcript: {
      type: String,
      default: null,
    },
    summary: {
      type: String,
      default: null,
    },
    sentiment: {
      type: String,
      enum: [...SENTIMENT_LIST, null],
      default: null,
    },
    intent: {
      type: String,
      trim: true,
      default: null,
    },
    objections: {
      type: [String],
      default: [],
    },
    requirements: {
      type: [String],
      default: [],
    },
    promisedActions: {
      type: [String],
      default: [],
    },
    suggestedOutcome: {
      type: String,
      enum: [...CALL_OUTCOME_LIST, null],
      default: null,
    },
    recommendedNextAction: {
      type: String,
      trim: true,
      default: null,
    },
    extractedCallbackDate: {
      type: Date,
      default: null,
    },
    qualityScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    retryCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastError: {
      type: String,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    requestedBy: {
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

callAnalysisSchema.index({ organizationId: 1, status: 1, createdAt: -1 });
callAnalysisSchema.index({ organizationId: 1, customerId: 1, createdAt: -1 });

export const CallAnalysis = mongoose.model('CallAnalysis', callAnalysisSchema);
