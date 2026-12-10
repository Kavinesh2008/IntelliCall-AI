import { Router } from 'express';
import * as callController from '../controllers/call.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { webhookRateLimiter } from '../middlewares/rateLimit.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  incomingWebhookValidator,
  statusWebhookValidator,
} from '../validators/call.validator.js';

const router = Router();

router.get('/provider-status', authenticate, callController.getTelephonyStatus);

router.post(
  '/webhooks/:provider/status',
  webhookRateLimiter,
  validate(statusWebhookValidator),
  callController.handleStatusWebhook
);
router.post(
  '/webhooks/:provider/incoming',
  webhookRateLimiter,
  validate(incomingWebhookValidator),
  callController.handleIncomingWebhook
);

export default router;
