import mongoose from 'mongoose';
import {
  TASK_PRIORITY,
  TASK_PRIORITY_LIST,
  TASK_STATUS,
  TASK_STATUS_LIST,
} from '../constants/task.js';

const taskCommentSchema = new mongoose.Schema(
  {
    content: { type: String, required: true, trim: true, maxlength: 1500 },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const taskSchema = new mongoose.Schema(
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
    relatedLeadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null,
    },
    relatedCustomerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
    },
    relatedCallId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Call',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      minlength: [2, 'Task title must be at least 2 characters'],
      maxlength: [160, 'Task title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: null,
    },
    priority: {
      type: String,
      enum: TASK_PRIORITY_LIST,
      default: TASK_PRIORITY.MEDIUM,
    },
    dueDate: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: TASK_STATUS_LIST,
      default: TASK_STATUS.TODO,
      required: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    reminderSentAt: {
      type: Date,
      default: null,
    },
    comments: {
      type: [taskCommentSchema],
      default: [],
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

taskSchema.index({ organizationId: 1, assignedTo: 1, status: 1, dueDate: 1 });
taskSchema.index({ organizationId: 1, branchId: 1, status: 1, dueDate: 1 });
taskSchema.index({ organizationId: 1, relatedLeadId: 1 });

export const Task = mongoose.model('Task', taskSchema);
