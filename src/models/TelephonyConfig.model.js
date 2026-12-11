import mongoose from 'mongoose';
import { TELEPHONY_PROVIDER_LIST, TELEPHONY_PROVIDERS } from '../constants/call.js';

const centralNumberSchema = new mongoose.Schema(
  {
    number: {
      type: String,
      trim: true,
      default: '',
    },
    label: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: false,
    },
    routingMode: {
      type: String,
      enum: ['QUEUE', 'ROUND_ROBIN', 'BRANCH_DEFAULT', 'EXTENSION'],
      default: 'QUEUE',
    },
    defaultBranchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      default: null,
    },
    callerIdName: {
      type: String,
      trim: true,
      default: 'IntelliCall AI',
    },
  },
  { _id: false }
);

const telephonyConfigSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      unique: true,
    },
    activeProvider: {
      type: String,
      enum: TELEPHONY_PROVIDER_LIST,
      default: TELEPHONY_PROVIDERS.MOCK,
      required: true,
    },
    asterisk: {
      host: { type: String, trim: true, default: '' },
      ariBaseUrl: { type: String, trim: true, default: '' },
      ariUsername: { type: String, trim: true, default: '' },
      ariPassword: { type: String, select: false, default: '' },
      ariAppName: { type: String, trim: true, default: 'intellicall-stasis' },
      amiPort: { type: Number, default: 5038 },
      amiUsername: { type: String, trim: true, default: '' },
      amiPassword: { type: String, select: false, default: '' },
      wssUrl: { type: String, trim: true, default: '' },
      sipDomain: { type: String, trim: true, default: '' },
      stunServers: {
        type: [{ type: String, trim: true }],
        default: ['stun:stun.l.google.com:19302'],
      },
      contextInternal: { type: String, trim: true, default: 'from-internal' },
      contextInbound: { type: String, trim: true, default: 'from-pstn' },
      contextOutbound: { type: String, trim: true, default: 'to-pstn' },
      dtlsSrtpEnabled: { type: Boolean, default: true },
      webhookSecret: { type: String, select: false, default: '' },
      connectionStatus: {
        type: String,
        enum: ['NOT_CONFIGURED', 'CONFIGURED', 'CONNECTED', 'UNREACHABLE'],
        default: 'NOT_CONFIGURED',
      },
      lastTestedAt: { type: Date, default: null },
      lastTestMessage: { type: String, default: null },
    },
    sipTrunk: {
      configured: { type: Boolean, default: false },
      providerName: { type: String, trim: true, default: '' },
      sipHost: { type: String, trim: true, default: '' },
      sipUsername: { type: String, trim: true, default: '' },
      sipPassword: { type: String, select: false, default: '' },
      status: {
        type: String,
        enum: ['NOT_CONFIGURED', 'CONFIGURED', 'VERIFIED'],
        default: 'NOT_CONFIGURED',
      },
    },
    // Exactly TWO centrally managed virtual numbers per organization (1 inbound + 1 outbound)
    centralInboundNumber: {
      type: centralNumberSchema,
      default: () => ({ label: 'Central Inbound Line', isActive: false }),
    },
    centralOutboundNumber: {
      type: centralNumberSchema,
      default: () => ({ label: 'Central Outbound Caller ID', isActive: false }),
    },
    recording: {
      enabledForInternal: { type: Boolean, default: true },
      enabledForExternal: { type: Boolean, default: true },
      storageAdapter: {
        type: String,
        enum: ['local-ref', 'local-fs', 's3'],
        default: 'local-ref',
      },
      retentionDays: { type: Number, default: 90, min: 1, max: 3650 },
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
        if (ret.asterisk) {
          ret.asterisk.hasAriPassword = Boolean(ret.asterisk.ariPassword);
          ret.asterisk.hasAmiPassword = Boolean(ret.asterisk.amiPassword);
          ret.asterisk.hasWebhookSecret = Boolean(ret.asterisk.webhookSecret);
          delete ret.asterisk.ariPassword;
          delete ret.asterisk.amiPassword;
          delete ret.asterisk.webhookSecret;
        }
        if (ret.sipTrunk) {
          ret.sipTrunk.hasSipPassword = Boolean(ret.sipTrunk.sipPassword);
          delete ret.sipTrunk.sipPassword;
        }
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        if (ret.asterisk) {
          delete ret.asterisk.ariPassword;
          delete ret.asterisk.amiPassword;
          delete ret.asterisk.webhookSecret;
        }
        if (ret.sipTrunk) {
          delete ret.sipTrunk.sipPassword;
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const TelephonyConfig = mongoose.model(
  'TelephonyConfig',
  telephonyConfigSchema
);
