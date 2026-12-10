import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { RECORDING_STATUS } from '../constants/call.js';
import { ANALYSIS_STATUS } from '../constants/conversation.js';
import { FOLLOWUP_STATUS } from '../constants/followUp.js';
import { NOTIFICATION_TYPES } from '../constants/notification.js';
import { TASK_STATUS } from '../constants/task.js';
import { aiProvider } from '../integrations/ai/AiProvider.js';
import { CallAnalysis } from '../models/CallAnalysis.model.js';
import { CallRecording } from '../models/CallRecording.model.js';
import { FollowUp } from '../models/FollowUp.model.js';
import { Task } from '../models/Task.model.js';
import { processCallAnalysisJob } from '../services/conversation/conversationIntelligence.service.js';
import { syncCustomerMemory } from '../services/customerMemory.service.js';
import { createNotification } from '../services/notification.service.js';

const activeJobs = new Set();
const jobState = new Map();
let schedulerTimer = null;

/**
 * Runs a named job safely with in-process mutual exclusion to prevent overlap.
 */
export const runIdempotentJob = async (jobName, handler) => {
  if (activeJobs.has(jobName)) {
    return { jobName, skipped: true, reason: 'Already running' };
  }

  if (mongoose.connection.readyState !== 1) {
    return { jobName, skipped: true, reason: 'Database not connected' };
  }

  activeJobs.add(jobName);
  const startedAt = new Date();
  try {
    const result = await handler();
    jobState.set(jobName, {
      lastRunAt: startedAt,
      lastStatus: 'SUCCESS',
      lastResult: result,
      lastError: null,
    });
    return { jobName, skipped: false, status: 'SUCCESS', result };
  } catch (error) {
    jobState.set(jobName, {
      lastRunAt: startedAt,
      lastStatus: 'FAILED',
      lastResult: null,
      lastError: error.message,
    });
    return { jobName, skipped: false, status: 'FAILED', error: error.message };
  } finally {
    activeJobs.delete(jobName);
  }
};

export const markOverdueFollowUpsJob = async () => {
  const now = new Date();
  const overdueItems = await FollowUp.find({
    status: { $in: [FOLLOWUP_STATUS.PENDING, FOLLOWUP_STATUS.RESCHEDULED] },
    scheduledAt: { $lt: now },
  }).limit(200);

  let updatedCount = 0;
  for (const item of overdueItems) {
    item.status = FOLLOWUP_STATUS.OVERDUE;
    await item.save();
    updatedCount += 1;

    await createNotification({
      organizationId: item.organizationId,
      branchId: item.branchId,
      recipientId: item.assignedTo,
      type: NOTIFICATION_TYPES.FOLLOWUP_OVERDUE,
      title: 'Follow-up Overdue',
      message: `A scheduled follow-up from ${item.scheduledAt.toISOString()} is overdue.`,
      entityType: 'FollowUp',
      entityId: item._id,
      dedupeKey: `followup-overdue:${item._id.toString()}`,
    });
  }

  return { updatedCount };
};

export const sendFollowUpRemindersJob = async () => {
  const now = new Date();
  const soon = new Date(now.getTime() + 30 * 60 * 1000);
  const dueItems = await FollowUp.find({
    status: { $in: [FOLLOWUP_STATUS.PENDING, FOLLOWUP_STATUS.RESCHEDULED] },
    reminderSentAt: null,
    scheduledAt: { $gte: now, $lte: soon },
  }).limit(200);

  let remindedCount = 0;
  for (const item of dueItems) {
    await createNotification({
      organizationId: item.organizationId,
      branchId: item.branchId,
      recipientId: item.assignedTo,
      type: NOTIFICATION_TYPES.FOLLOWUP_REMINDER,
      title: 'Upcoming Follow-up Reminder',
      message: `You have a follow-up scheduled at ${item.scheduledAt.toISOString()}.`,
      entityType: 'FollowUp',
      entityId: item._id,
      dedupeKey: `followup-reminder:${item._id.toString()}:${item.scheduledAt.getTime()}`,
    });
    item.reminderSentAt = now;
    await item.save();
    remindedCount += 1;
  }

  return { remindedCount };
};

export const markOverdueTasksJob = async () => {
  const now = new Date();
  const overdueTasks = await Task.find({
    status: { $in: [TASK_STATUS.TODO, TASK_STATUS.IN_PROGRESS] },
    dueDate: { $lt: now },
  }).limit(200);

  let updatedCount = 0;
  for (const task of overdueTasks) {
    task.status = TASK_STATUS.OVERDUE;
    await task.save();
    updatedCount += 1;

    await createNotification({
      organizationId: task.organizationId,
      branchId: task.branchId,
      recipientId: task.assignedTo,
      type: NOTIFICATION_TYPES.TASK_DEADLINE,
      title: 'Task Overdue',
      message: `Task '${task.title}' passed its deadline.`,
      entityType: 'Task',
      entityId: task._id,
      dedupeKey: `task-overdue:${task._id.toString()}`,
    });
  }

  return { updatedCount };
};

export const processPendingCallAnalysesJob = async () => {
  if (!aiProvider.isConfigured()) {
    return { processedCount: 0, skippedReason: 'AI provider not configured' };
  }

  const pending = await CallAnalysis.find({
    status: ANALYSIS_STATUS.PENDING,
    retryCount: { $lt: 3 },
  }).limit(20);

  let processedCount = 0;
  for (const job of pending) {
    const updated = await processCallAnalysisJob({ analysisId: job._id });
    if (updated.status === ANALYSIS_STATUS.COMPLETED && updated.customerId) {
      await syncCustomerMemory({ customerId: updated.customerId });
    }
    processedCount += 1;
  }

  return { processedCount };
};

export const cleanupExpiredRecordingsJob = async () => {
  const now = new Date();
  const result = await CallRecording.updateMany(
    {
      status: { $in: [RECORDING_STATUS.AVAILABLE, RECORDING_STATUS.PENDING] },
      retentionExpiresAt: { $ne: null, $lt: now },
    },
    {
      $set: {
        status: RECORDING_STATUS.EXPIRED,
        storageRef: null,
        deletedAt: now,
      },
    }
  );

  return { expiredCount: result.modifiedCount || 0 };
};

export const runAllScheduledJobs = async () => {
  return Promise.all([
    runIdempotentJob('markOverdueFollowUps', markOverdueFollowUpsJob),
    runIdempotentJob('sendFollowUpReminders', sendFollowUpRemindersJob),
    runIdempotentJob('markOverdueTasks', markOverdueTasksJob),
    runIdempotentJob('processPendingCallAnalyses', processPendingCallAnalysesJob),
    runIdempotentJob('cleanupExpiredRecordings', cleanupExpiredRecordingsJob),
  ]);
};

export const getJobStatuses = () => Object.fromEntries(jobState.entries());

export const startDevJobScheduler = (intervalMs = 60_000) => {
  if (!env.enableDevJobScheduler || env.nodeEnv === 'test' || schedulerTimer) {
    return false;
  }
  schedulerTimer = setInterval(() => {
    runAllScheduledJobs().catch((err) =>
      console.error('[JOBS] Scheduler tick error:', err.message)
    );
  }, intervalMs);
  schedulerTimer.unref();
  console.info(`[JOBS] Development job scheduler active (${intervalMs}ms)`);
  return true;
};

export const stopDevJobScheduler = () => {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
};
