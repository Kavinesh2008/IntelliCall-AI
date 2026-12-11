import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import {
  CALL_STATUS,
  RECORDING_STATUS,
  TELEPHONY_PROVIDERS,
} from '../../constants/call.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiError } from '../../utils/ApiError.js';
import { TelephonyProvider } from './TelephonyProvider.js';

const PLIVO_STATUS_MAP = {
  queued: CALL_STATUS.INITIATED,
  ringing: CALL_STATUS.RINGING,
  'in-progress': CALL_STATUS.ANSWERED,
  answered: CALL_STATUS.ANSWERED,
  completed: CALL_STATUS.COMPLETED,
  busy: CALL_STATUS.BUSY,
  'no-answer': CALL_STATUS.NO_ANSWER,
  failed: CALL_STATUS.FAILED,
  cancel: CALL_STATUS.CANCELLED,
  canceled: CALL_STATUS.CANCELLED,
};

/**
 * Optional Plivo REST v1 telephony adapter.
 * Activated only when PLIVO_AUTH_ID / PLIVO_AUTH_TOKEN / PLIVO_CALLER_ID are configured.
 */
export class PlivoProvider extends TelephonyProvider {
  get name() {
    return TELEPHONY_PROVIDERS.PLIVO;
  }

  get isSimulated() {
    return false;
  }

  isConfigured() {
    const { authId, authToken, callerId, baseUrl } = env.plivo;
    return Boolean(authId && authToken && callerId && baseUrl);
  }

  ensureConfigured() {
    if (!this.isConfigured()) {
      throw new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        'Plivo telephony provider is selected but PLIVO_* credentials are not configured'
      );
    }
  }

  buildAuthHeader() {
    const token = Buffer.from(
      `${env.plivo.authId}:${env.plivo.authToken}`,
      'utf8'
    ).toString('base64');
    return `Basic ${token}`;
  }

  async initiateCall({ callerNumber, customerNumber, answerUrl = null }) {
    this.ensureConfigured();
    const endpoint = `${env.plivo.baseUrl.replace(/\/$/, '')}/v1/Account/${env.plivo.authId}/Call/`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: this.buildAuthHeader(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: callerNumber || env.plivo.callerId,
          to: customerNumber,
          answer_url: answerUrl || 'https://s3.amazonaws.com/static.plivo.com/answer.xml',
          answer_method: 'POST',
        }),
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new ApiError(
          HTTP_STATUS.BAD_GATEWAY,
          payload?.error || `Plivo call initiation failed (${response.status})`
        );
      }

      const callUuid = Array.isArray(payload.request_uuid)
        ? payload.request_uuid[0]
        : payload.request_uuid || `plivo_${crypto.randomUUID()}`;

      return {
        provider: this.name,
        isSimulated: false,
        providerCallSid: callUuid,
        status: CALL_STATUS.INITIATED,
        rawResponse: payload,
      };
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        `Plivo API request failed: ${error.message}`
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  async getCallDetails(providerCallSid) {
    this.ensureConfigured();
    const endpoint = `${env.plivo.baseUrl.replace(/\/$/, '')}/v1/Account/${env.plivo.authId}/Call/${encodeURIComponent(providerCallSid)}/`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(endpoint, {
        method: 'GET',
        headers: {
          Authorization: this.buildAuthHeader(),
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new ApiError(
          HTTP_STATUS.BAD_GATEWAY,
          payload?.error || `Failed to fetch Plivo call details (${response.status})`
        );
      }

      const mappedStatus =
        PLIVO_STATUS_MAP[String(payload.call_status || payload.CallStatus || '').toLowerCase()] ||
        CALL_STATUS.INITIATED;

      return {
        provider: this.name,
        isSimulated: false,
        providerCallSid,
        status: mappedStatus,
        durationSeconds: Number(payload.call_duration || 0),
        recordingUrl: payload.recording_url || null,
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  processCallStatus(payload = {}) {
    const rawStatus = String(
      payload.CallStatus || payload.status || payload.Status || ''
    ).toLowerCase();
    const mappedStatus = PLIVO_STATUS_MAP[rawStatus];
    if (!mappedStatus) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `Unsupported Plivo call status: '${rawStatus}'`
      );
    }

    const providerCallSid = payload.CallUUID || payload.CallSid || payload.providerCallSid;
    if (!providerCallSid) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Plivo webhook payload missing CallUUID or CallSid'
      );
    }

    const recordingUrl = payload.RecordUrl || payload.RecordingUrl || null;
    return {
      provider: this.name,
      isSimulated: false,
      providerCallSid,
      status: mappedStatus,
      durationSeconds: Number(payload.Duration || payload.durationSeconds || 0),
      recordingSid: payload.RecordingID || payload.RecordingSid || (recordingUrl ? `${providerCallSid}_PLVREC` : null),
      recordingSourceRef: recordingUrl,
      recordingStatus: recordingUrl ? RECORDING_STATUS.AVAILABLE : null,
      failureReason: payload.HangupCause || payload.Reason || null,
      eventKey: payload.eventKey || `plivo:${providerCallSid}:${rawStatus}:${payload.EventTime || ''}`,
    };
  }

  async getRecordingDetails(providerCallSid) {
    const details = await this.getCallDetails(providerCallSid);
    return {
      provider: this.name,
      isSimulated: false,
      providerCallSid,
      providerRecordingSid: details.recordingUrl ? `${providerCallSid}_PLVREC` : null,
      sourceRef: details.recordingUrl,
      durationSeconds: details.durationSeconds || 0,
      status: details.recordingUrl
        ? RECORDING_STATUS.AVAILABLE
        : RECORDING_STATUS.PENDING,
    };
  }

  verifyWebhookSignature(req) {
    const secret = env.plivo.webhookSecret;
    if (!secret) {
      return false;
    }

    const headerSecret = req.headers?.['x-plivo-webhook-secret'];
    if (headerSecret) {
      const a = Buffer.from(String(headerSecret), 'utf8');
      const b = Buffer.from(String(secret), 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    }

    const signature = req.headers?.['x-plivo-signature-v2'];
    if (signature && req.rawBody) {
      const computed = crypto
        .createHmac('sha256', secret)
        .update(req.rawBody)
        .digest('base64');
      const a = Buffer.from(String(signature), 'utf8');
      const b = Buffer.from(computed, 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    }

    return false;
  }
}
