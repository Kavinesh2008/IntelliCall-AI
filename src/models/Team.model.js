import mongoose from 'mongoose';
import { WEEK_DAYS } from '../constants/organization.js';
import {
  TEAM_DISTRIBUTION_STRATEGIES,
  TEAM_DISTRIBUTION_STRATEGY_LIST,
  TEAM_STATUS,
  TEAM_STATUS_LIST,
} from '../constants/team.js';

const workingHoursSchema = new mongoose.Schema(
  {
    start: {
      type: String,
      trim: true,
      default: '09:00',
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Working hours start must be HH:mm'],
    },
    end: {
      type: String,
      trim: true,
      default: '18:00',
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Working hours end must be HH:mm'],
    },
  },
  { _id: false }
);

const capacitySchema = new mongoose.Schema(
  {
    maxMembers: {
      type: Number,
      default: 20,
      min: [1, 'Team maxMembers must be at least 1'],
      max: [500, 'Team maxMembers cannot exceed 500'],
    },
    maxActiveLeads: {
      type: Number,
      default: 500,
      min: [1, 'Team maxActiveLeads must be at least 1'],
      max: [50000, 'Team maxActiveLeads cannot exceed 50000'],
    },
  },
  { _id: false }
);

const leadDistributionConfigSchema = new mongoose.Schema(
  {
    autoDistributionEnabled: {
      type: Boolean,
      default: true,
    },
    strategy: {
      type: String,
      enum: TEAM_DISTRIBUTION_STRATEGY_LIST,
      default: TEAM_DISTRIBUTION_STRATEGIES.LEAST_ACTIVE,
    },
  },
  { _id: false }
);

const teamSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization ID is required'],
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: [true, 'Branch ID is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Team name is required'],
      trim: true,
      minlength: [2, 'Team name must be at least 2 characters'],
      maxlength: [120, 'Team name cannot exceed 120 characters'],
    },
    code: {
      type: String,
      required: [true, 'Team code is required'],
      uppercase: true,
      trim: true,
      minlength: [2, 'Team code must be at least 2 characters'],
      maxlength: [30, 'Team code cannot exceed 30 characters'],
      match: [
        /^[A-Z0-9_-]+$/,
        'Team code may only contain uppercase letters, digits, hyphens, and underscores',
      ],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: null,
    },
    teamLeaderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    capacity: {
      type: capacitySchema,
      default: () => ({}),
    },
    workingDays: {
      type: [{ type: String, enum: WEEK_DAYS }],
      default: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
    },
    workingHours: {
      type: workingHoursSchema,
      default: () => ({}),
    },
    leadDistribution: {
      type: leadDistributionConfigSchema,
      default: () => ({}),
    },
    status: {
      type: String,
      enum: {
        values: TEAM_STATUS_LIST,
        message: 'Invalid team status: {VALUE}',
      },
      default: TEAM_STATUS.ACTIVE,
      required: true,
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

teamSchema.index({ organizationId: 1, branchId: 1, code: 1 }, { unique: true });
teamSchema.index({ organizationId: 1, branchId: 1, status: 1 });
teamSchema.index({ organizationId: 1, teamLeaderId: 1 });

export const Team = mongoose.model('Team', teamSchema);
