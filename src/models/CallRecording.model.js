import mongoose from 'mongoose';
import {
  RECORDING_STATUS,
  RECORDING_STATUS_LIST,
  TELEPHONY_PROVIDER_LIST,
} from '../constants/call.js';

const callRecordingSchema = new mongoose.Schema(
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
    provider: {
      type: String,
      enum: TELEPHONY_PROVIDER_LIST,
      required: true,
    },
    isSimulated: {
      type: Boolean,
      required: true,
      default: false,
    },
    providerRecordingSid: {
      type: String,
      trim: true,
      default: null,
    },
    storageProvider: {
      type: String,
      trim: true,
      default: 'local-ref',
    },
    // Internal storage pointer only; never expose directly or store audio binaries
    storageRef: {
      type: String,
      trim: true,
      select: false,
      default: null,
    },
    mimeType: {
      type: String,
      trim: true,
      default: 'audio/mpeg',
    },
    durationSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: RECORDING_STATUS_LIST,
      default: RECORDING_STATUS.PENDING,
      required: true,
    },
    consentRecorded: {
      type: Boolean,
      default: false,
    },
    retentionExpiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.storageRef;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        delete ret.storageRef;
        delete ret.__v;
        return ret;
      },
    },
  }
);

callRecordingSchema.index({ organizationId: 1, status: 1, retentionExpiresAt: 1 });

export const CallRecording = mongoose.model(
  'CallRecording',
  callRecordingSchema
);
