import { Router } from 'express';
import * as governanceController from '../controllers/governance.controller.js';
import {
  authenticate,
  enforceOrganizationScope,
} from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  listNotificationsValidator,
  notificationIdParamValidator,
} from '../validators/governance.validator.js';

const router = Router();

router.use(authenticate, enforceOrganizationScope({ requireAssigned: true }));

router.get(
  '/',
  validate(listNotificationsValidator),
  governanceController.listNotifications
);

router.get('/unread-count', governanceController.getUnreadNotificationCount);

router.patch('/read-all', governanceController.markAllNotificationsRead);

router.patch(
  '/:notificationId/read',
  validate(notificationIdParamValidator),
  governanceController.markNotificationRead
);

router.delete(
  '/:notificationId',
  validate(notificationIdParamValidator),
  governanceController.deleteNotification
);

export default router;
