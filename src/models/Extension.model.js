import mongoose from 'mongoose';

export const EXTENSION_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
});

const extensionAssignmentHistorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: ['GENERATED', 'ASSIGNED', 'REASSIGNED', 'DEACTIVATED', 'REACTIVATED'],
      required: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: null,
    },
    at: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const extensionSchema = new mongoose.Schema(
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
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    extensionNumber: {
      type: String,
      required: [true, 'Extension number is required'],
      trim: true,
      match: [/^\d{3,6}$/, 'Extension must be 3 to 6 digits (e.g. 1001)'],
    },
    sipUsername: {
      type: String,
      required: true,
      trim: true,
    },
    // Secret used exclusively by Asterisk PJSIP endpoint registration; hidden from default queries
    sipSecret: {
      type: String,
      required: true,
      select: false,
    },
    displayName: {
      type: String,
      trim: true,
      default: null,
    },
    webrtcEnabled: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: Object.values(EXTENSION_STATUS),
      default: EXTENSION_STATUS.ACTIVE,
      required: true,
    },
    assignmentHistory: {
      type: [extensionAssignmentHistorySchema],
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
        delete ret.sipSecret;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        delete ret.sipSecret;
        delete ret.__v;
        return ret;
      },
    },
  }
);

extensionSchema.index(
  { organizationId: 1, extensionNumber: 1 },
  { unique: true }
);
extensionSchema.index({ organizationId: 1, branchId: 1, status: 1 });
extensionSchema.index(
  { organizationId: 1, userId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      userId: { $type: 'objectId' },
      status: EXTENSION_STATUS.ACTIVE,
    },
  }
);

export const Extension = mongoose.model('Extension', extensionSchema);
