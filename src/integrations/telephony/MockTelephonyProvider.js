import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import {
  CALL_STATUS,
  RECORDING_STATUS,
  TELEPHONY_PROVIDERS,
} from '../../constants/call.js';
import { TelephonyProvider } from './TelephonyProvider.js';

/**
 * Completely free development/testing telephony provider.
 * Always marks calls with isSimulated: true so mock calls are never mistaken for real calls.
 */
export class MockTelephonyProvider extends TelephonyProvider {
  get name() {
    return TELEPHONY_PROVIDERS.MOCK;
  }

  get isSimulated() {
    return true;
  }

  isConfigured() {
    return true;
  }

  async initiateCall({ callerNumber, customerNumber, record }) {
    const providerCallSid = `MOCK_SID_${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    return {
      provider: this.name,
      isSimulated: true,
      providerCallSid,
      status: CALL_STATUS.INITIATED,
      callerNumber,
      customerNumber,
      recordingEnabled: Boolean(record),
      rawStatus: 'initiated-simulated',
    };
  }

  async getCallDetails(providerCallSid) {
    return {
      provider: this.name,
      isSimulated: true,
      providerCallSid,
      status: CALL_STATUS.COMPLETED,
      durationSeconds: 45,
    };
  }

  processCallStatus(payload = {}) {
    const allowedMap = {
      initiated: CALL_STATUS.INITIATED,
      ringing: CALL_STATUS.RINGING,
      answered: CALL_STATUS.ANSWERED,
      'in-progress': CALL_STATUS.ANSWERED,
      completed: CALL_STATUS.COMPLETED,
      busy: CALL_STATUS.BUSY,
      'no-answer': CALL_STATUS.NO_ANSWER,
      failed: CALL_STATUS.FAILED,
      canceled: CALL_STATUS.CANCELLED,
      cancelled: CALL_STATUS.CANCELLED,
    };

    const raw = String(payload.status || payload.Status || 'completed').toLowerCase();
    const mappedStatus =
      allowedMap[raw] ||
      (Object.values(CALL_STATUS).includes(String(payload.status).toUpperCase())
        ? String(payload.status).toUpperCase()
        : CALL_STATUS.COMPLETED);

    return {
      provider: this.name,
      isSimulated: true,
      providerCallSid: payload.providerCallSid || payload.CallSid,
      status: mappedStatus,
      durationSeconds: Number(payload.durationSeconds || payload.Duration || 0),
      recordingSid:
        payload.recordingSid ||
        (mappedStatus === CALL_STATUS.COMPLETED && payload.simulateRecording
          ? `MOCK_REC_${crypto.randomBytes(4).toString('hex').toUpperCase()}`
          : null),
      recordingStatus:
        mappedStatus === CALL_STATUS.COMPLETED && payload.simulateRecording
          ? RECORDING_STATUS.AVAILABLE
          : null,
      failureReason: payload.failureReason || null,
      eventKey:
        payload.eventKey ||
        `mock:${payload.providerCallSid || payload.CallSid}:${mappedStatus}`,
    };
  }

  async getRecordingDetails(providerCallSid) {
    return {
      provider: this.name,
      isSimulated: true,
      providerCallSid,
      providerRecordingSid: `MOCK_REC_${providerCallSid}`,
      durationSeconds: 45,
      mimeType: 'audio/mpeg',
      status: RECORDING_STATUS.AVAILABLE,
    };
  }

  verifyWebhookSignature(req) {
    if (process.env.NODE_ENV === 'production' || env.isProduction) {
      return false;
    }

    const configuredSecret = process.env.MOCK_WEBHOOK_SECRET;
    if (configuredSecret) {
      const providedSecret = req.headers?.['x-mock-webhook-secret'];
      if (typeof providedSecret !== 'string' || !providedSecret) {
        return false;
      }
      const expectedBuf = Buffer.from(configuredSecret, 'utf8');
      const providedBuf = Buffer.from(providedSecret, 'utf8');
      if (expectedBuf.length !== providedBuf.length) {
        return false;
      }
      return crypto.timingSafeEqual(expectedBuf, providedBuf);
    }

    return true;
  }
}
