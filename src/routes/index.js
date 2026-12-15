import { Router } from 'express';
import analyticsRoutes from './analytics.routes.js';
import auditLogRoutes from './auditLog.routes.js';
import authRoutes from './auth.routes.js';
import branchRoutes from './branch.routes.js';
import callRoutes from './call.routes.js';
import conversationRoutes from './conversation.routes.js';
import customerRoutes from './customer.routes.js';
import customerMemoryRoutes from './customerMemory.routes.js';
import employeeRoutes from './employee.routes.js';
import followUpRoutes from './followUp.routes.js';
import healthRoutes from './health.routes.js';
import {
  branchAdminRouter,
  superAdminRouter,
  teamLeaderRouter,
} from './hierarchy.routes.js';
import leadRoutes from './lead.routes.js';
import leadAssignmentRoutes from './leadAssignment.routes.js';
import notificationRoutes from './notification.routes.js';
import organizationRoutes from './organization.routes.js';
import reportRoutes from './report.routes.js';
import taskRoutes from './task.routes.js';
import teamRoutes from './team.routes.js';
import telephonyRoutes from './telephony.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/organizations', organizationRoutes);
router.use('/branches', branchRoutes);
router.use('/employees', employeeRoutes);
router.use('/teams', teamRoutes);
router.use('/customers', customerRoutes);
router.use('/leads', leadRoutes);
router.use('/lead-assignments', leadAssignmentRoutes);
router.use('/calls', callRoutes);
router.use('/telephony', telephonyRoutes);
router.use('/follow-ups', followUpRoutes);
router.use('/tasks', taskRoutes);
router.use('/conversations', conversationRoutes);
router.use('/customer-memory', customerMemoryRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/notifications', notificationRoutes);
router.use('/reports', reportRoutes);
router.use('/audit-logs', auditLogRoutes);
router.use('/super-admin', superAdminRouter);
router.use('/branch-admin', branchAdminRouter);
router.use('/team-leader', teamLeaderRouter);

export default router;
