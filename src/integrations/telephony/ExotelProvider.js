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

const EXOTEL_STATUS_MAP = {
  queued: CALL_STATUS.INITIATED,
  initiated: CALL_STATUS.INITIATED,
  ringing: CALL_STATUS.RINGING,
  'in-progress': CALL_STATUS.ANSWERED,
  answered: CALL_STATUS.ANSWERED,
  completed: CALL_STATUS.COMPLETED,
  busy: CALL_STATUS.BUSY,
  'no-answer': CALL_STATUS.NO_ANSWER,
  failed: CALL_STATUS.FAILED,
  canceled: CALL_STATUS.CANCELLED,
};

/**
 * Optional real Exotel REST v1 telephony adapter.
 * Activated only when TELEPHONY_PROVIDER=exotel and credentials are configured.
 */
export class ExotelProvider extends TelephonyProvider {
  get name() {
    return TELEPHONY_PROVIDERS.EXOTEL;
  }

  get isSimulated() {
    return false;
  }

  isConfigured() {
    const { apiKey, apiToken, accountSid, callerId, baseUrl } = env.exotel;
    return Boolean(apiKey && apiToken && accountSid && callerId && baseUrl);
  }

  ensureConfigured() {
    if (!this.isConfigured()) {
      throw new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        'Exotel telephony provider is selected but EXOTEL_* credentials are not configured'
      );
    }
  }

  buildAuthHeader() {
    const token = Buffer.from(
      `${env.exotel.apiKey}:${env.exotel.apiToken}`,
      'utf8'
    ).toString('base64');
    return `Basic ${token}`;
  }

  getOriginUrl() {
    const raw = (env.exotel.baseUrl || 'https://api.exotel.com').trim();
    try {
      return new URL(raw).origin;
    } catch {
      return raw.replace(/\/$/, '');
    }
  }

  async initiateCall({
    callerNumber,
    customerNumber,
    statusCallbackUrl,
    record = false,
  }) {
    this.ensureConfigured();

    const url = `${this.getOriginUrl()}/v1/Accounts/${env.exotel.accountSid}/Calls/connect.json`;
    const form = new URLSearchParams({
      From: callerNumber,
      To: customerNumber,
      CallerId: env.exotel.callerId,
      Record: record ? 'true' : 'false',
      ...(statusCallbackUrl ? { StatusCallback: statusCallbackUrl } : {}),
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: this.buildAuthHeader(),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
        signal: controller.signal,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new ApiError(
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          data?.RestException?.Message ||
            `Exotel call initiation failed with status ${response.status}`
        );
      }

      const callInfo = data.Call || data;
      if (!callInfo?.Sid) {
        throw new ApiError(
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          'Exotel did not return a Call Sid'
        );
      }

      return {
        provider: this.name,
        isSimulated: false,
        providerCallSid: callInfo.Sid,
        status:
          EXOTEL_STATUS_MAP[String(callInfo.Status || '').toLowerCase()] ||
          CALL_STATUS.INITIATED,
        callerNumber,
        customerNumber,
        recordingEnabled: Boolean(record),
        rawStatus: callInfo.Status || 'queued',
      };
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        error.name === 'AbortError'
          ? 'Exotel API request timed out'
          : `Exotel communication error: ${error.message}`
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  async getCallDetails(providerCallSid) {
    this.ensureConfigured();

    const url = `${this.getOriginUrl()}/v1/Accounts/${env.exotel.accountSid}/Calls/${encodeURIComponent(providerCallSid)}.json`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(url, {
        headers: { Authorization: this.buildAuthHeader() },
        signal: controller.signal,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new ApiError(
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          `Failed to fetch Exotel call details (${response.status})`
        );
      }
      const callInfo = data.Call || data;
      return {
        provider: this.name,
        isSimulated: false,
        providerCallSid: callInfo.Sid || providerCallSid,
        status:
          EXOTEL_STATUS_MAP[String(callInfo.Status || '').toLowerCase()] ||
          CALL_STATUS.INITIATED,
        durationSeconds: Number(callInfo.Duration || 0),
        recordingUrl: callInfo.RecordingUrl || null,
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  processCallStatus(payload = {}) {
    const rawStatus = String(payload.Status || payload.status || '').toLowerCase();
    const mappedStatus = EXOTEL_STATUS_MAP[rawStatus];
    if (!mappedStatus) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `Unsupported Exotel call status: '${rawStatus}'`
      );
    }

    const providerCallSid = payload.CallSid || payload.Sid;
    if (!providerCallSid) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Exotel webhook payload missing CallSid'
      );
    }

    const recordingUrl = payload.RecordingUrl || null;
    return {
      provider: this.name,
      isSimulated: false,
      providerCallSid,
      status: mappedStatus,
      durationSeconds: Number(
        payload.ConversationDuration || payload.Duration || 0
      ),
      recordingSid: payload.RecordingSid || (recordingUrl ? `${providerCallSid}_REC` : null),
      recordingSourceRef: recordingUrl,
      recordingStatus: recordingUrl ? RECORDING_STATUS.AVAILABLE : null,
      failureReason: payload.Reason || null,
      eventKey: `exotel:${providerCallSid}:${rawStatus}:${payload.DateUpdated || ''}`,
    };
  }

  async getRecordingDetails(providerCallSid) {
    const details = await this.getCallDetails(providerCallSid);
    return {
      provider: this.name,
      isSimulated: false,
      providerCallSid,
      providerRecordingSid: details.recordingUrl ? `${providerCallSid}_REC` : null,
      sourceRef: details.recordingUrl,
      durationSeconds: details.durationSeconds || 0,
      status: details.recordingUrl
        ? RECORDING_STATUS.AVAILABLE
        : RECORDING_STATUS.PENDING,
    };
  }

  verifyWebhookSignature(req) {
    const secret = env.exotel.webhookSecret;
    if (!secret) {
      return false;
    }

    const headerOrQuerySecret =
      req.headers?.['x-exotel-webhook-secret'] || req.query?.secret;
    if (headerOrQuerySecret) {
      const a = Buffer.from(String(headerOrQuerySecret), 'utf8');
      const b = Buffer.from(String(secret), 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    }

    const signature = req.headers?.['x-exotel-signature'];
    if (signature && req.rawBody) {
      const computed = crypto
        .createHmac('sha256', secret)
        .update(req.rawBody)
        .digest('hex');
      const a = Buffer.from(String(signature), 'utf8');
      const b = Buffer.from(computed, 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    }

    return false;
  }
}
