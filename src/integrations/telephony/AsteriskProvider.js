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

const ASTERISK_STATUS_MAP = {
  ring: CALL_STATUS.RINGING,
  ringing: CALL_STATUS.RINGING,
  down: CALL_STATUS.INITIATED,
  dialing: CALL_STATUS.INITIATED,
  up: CALL_STATUS.ANSWERED,
  answered: CALL_STATUS.ANSWERED,
  'in-progress': CALL_STATUS.ANSWERED,
  completed: CALL_STATUS.COMPLETED,
  hangup: CALL_STATUS.COMPLETED,
  normal_clearing: CALL_STATUS.COMPLETED,
  busy: CALL_STATUS.BUSY,
  no_answer: CALL_STATUS.NO_ANSWER,
  'no-answer': CALL_STATUS.NO_ANSWER,
  failed: CALL_STATUS.FAILED,
  cancel: CALL_STATUS.CANCELLED,
  cancelled: CALL_STATUS.CANCELLED,
};

/**
 * Asterisk PBX (PJSIP + ARI + WebRTC) telephony adapter.
 * Connects to a live Asterisk REST Interface (ARI) when configured;
 * never fabricates live connectivity or audio when Asterisk is offline.
 */
export class AsteriskProvider extends TelephonyProvider {
  get name() {
    return TELEPHONY_PROVIDERS.ASTERISK;
  }

  get isSimulated() {
    return false;
  }

  isConfigured(overrideConfig = null) {
    const cfg = overrideConfig || env.asterisk;
    return Boolean(cfg?.ariBaseUrl && cfg?.ariUsername && cfg?.ariPassword);
  }

  buildBasicAuthHeader(username, password) {
    const token = Buffer.from(`${username}:${password}`, 'utf8').toString('base64');
    return `Basic ${token}`;
  }

  /**
   * Probes the configured Asterisk ARI `/ari/asterisk/info` endpoint with a short timeout.
   * Never reports connected unless Asterisk returns HTTP 200 JSON.
   */
  async testAriConnection(asteriskCfg = {}) {
    const ariBaseUrl = (asteriskCfg.ariBaseUrl || env.asterisk.ariBaseUrl || '').replace(/\/$/, '');
    const ariUsername = asteriskCfg.ariUsername || env.asterisk.ariUsername || '';
    const ariPassword = asteriskCfg.ariPassword || env.asterisk.ariPassword || '';

    if (!ariBaseUrl || !ariUsername || !ariPassword) {
      return {
        connected: false,
        status: 'NOT_CONFIGURED',
        message: 'Asterisk ARI Base URL, ARI Username, and ARI Password are required to test connectivity.',
      };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);

    try {
      const response = await fetch(`${ariBaseUrl}/ari/asterisk/info`, {
        method: 'GET',
        headers: {
          Authorization: this.buildBasicAuthHeader(ariUsername, ariPassword),
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          connected: false,
          status: 'UNREACHABLE',
          httpStatus: response.status,
          message: `Asterisk ARI responded with HTTP ${response.status}`,
        };
      }

      const info = await response.json().catch(() => ({}));
      return {
        connected: true,
        status: 'CONNECTED',
        httpStatus: response.status,
        message: 'Connected to Asterisk ARI successfully',
        asteriskInfo: {
          version: info?.system?.version || null,
          entityId: info?.system?.entity_id || null,
          status: info?.status?.startup_time ? 'RUNNING' : 'OK',
        },
      };
    } catch (error) {
      return {
        connected: false,
        status: 'UNREACHABLE',
        message:
          error?.name === 'AbortError'
            ? 'Connection timed out while contacting Asterisk ARI (4.5s timeout)'
            : `Unable to reach Asterisk ARI: ${error.message}`,
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  async initiateCall({
    callerNumber,
    customerNumber,
    callerExtension = null,
    record = true,
    asteriskConfig = null,
    context = null,
  }) {
    const ariBaseUrl = (asteriskConfig?.ariBaseUrl || env.asterisk.ariBaseUrl || '').replace(/\/$/, '');
    const ariUsername = asteriskConfig?.ariUsername || env.asterisk.ariUsername || '';
    const ariPassword = asteriskConfig?.ariPassword || env.asterisk.ariPassword || '';
    const ariAppName = asteriskConfig?.ariAppName || 'intellicall-stasis';
    const targetContext = context || asteriskConfig?.contextOutbound || 'to-pstn';
    const sipTrunk = asteriskConfig?.sipTrunk || targetContext;

    if (!ariBaseUrl || !ariUsername || !ariPassword) {
      throw new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        'Asterisk connection not configured. Contact your system administrator.'
      );
    }

    if (!sipTrunk) {
      throw new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        'Outbound mobile calling requires a configured SIP trunk.'
      );
    }

    // Ring telecaller's SIP/WebRTC extension first when assigned, then bridge to outbound trunk dialplan
    const endpoint = callerExtension
      ? `PJSIP/${callerExtension}`
      : `PJSIP/${customerNumber}@${sipTrunk}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const url = new URL(`${ariBaseUrl}/ari/channels`);
      url.searchParams.set('endpoint', endpoint);
      if (callerExtension) {
        url.searchParams.set('extension', customerNumber);
        url.searchParams.set('context', targetContext);
        url.searchParams.set('priority', '1');
      } else {
        url.searchParams.set('app', ariAppName);
      }
      url.searchParams.set('callerId', callerNumber);

      const response = await fetch(url.toString(), {
        method: 'POST',
        headers: {
          Authorization: this.buildBasicAuthHeader(ariUsername, ariPassword),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          variables: {
            CALLERID_NUM: callerNumber,
            AGENT_EXT: callerExtension || '',
            DESTINATION_NUM: customerNumber,
            RECORD_CALL: record ? '1' : '0',
          },
        }),
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new ApiError(
          HTTP_STATUS.BAD_GATEWAY,
          payload?.message || `Asterisk ARI rejected channel origination (${response.status})`
        );
      }

      return {
        provider: this.name,
        isSimulated: false,
        providerCallSid: payload.id || `ast_${crypto.randomUUID()}`,
        status: CALL_STATUS.INITIATED,
        rawResponse: payload,
      };
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        `Asterisk ARI origination failed: ${error.message}`
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  async hangupCall(providerCallSid, asteriskConfig = null) {
    const ariBaseUrl = (asteriskConfig?.ariBaseUrl || env.asterisk.ariBaseUrl || '').replace(/\/$/, '');
    const ariUsername = asteriskConfig?.ariUsername || env.asterisk.ariUsername || '';
    const ariPassword = asteriskConfig?.ariPassword || env.asterisk.ariPassword || '';

    if (!ariBaseUrl || !ariUsername || !ariPassword) {
      throw new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        'Asterisk connection not configured. Contact your system administrator.'
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(
        `${ariBaseUrl}/ari/channels/${encodeURIComponent(providerCallSid)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: this.buildBasicAuthHeader(ariUsername, ariPassword),
          },
          signal: controller.signal,
        }
      );
      if (!response.ok && response.status !== 404) {
        throw new ApiError(
          HTTP_STATUS.BAD_GATEWAY,
          `Asterisk hangup failed (${response.status})`
        );
      }
      return { hungUp: true, status: CALL_STATUS.COMPLETED };
    } finally {
      clearTimeout(timeout);
    }
  }

  async holdCall(providerCallSid, hold = true, asteriskConfig = null) {
    const ariBaseUrl = (asteriskConfig?.ariBaseUrl || env.asterisk.ariBaseUrl || '').replace(/\/$/, '');
    const ariUsername = asteriskConfig?.ariUsername || env.asterisk.ariUsername || '';
    const ariPassword = asteriskConfig?.ariPassword || env.asterisk.ariPassword || '';

    if (!ariBaseUrl || !ariUsername || !ariPassword) {
      throw new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        'Asterisk connection not configured. Contact your system administrator.'
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(
        `${ariBaseUrl}/ari/channels/${encodeURIComponent(providerCallSid)}/hold`,
        {
          method: hold ? 'POST' : 'DELETE',
          headers: {
            Authorization: this.buildBasicAuthHeader(ariUsername, ariPassword),
          },
          signal: controller.signal,
        }
      );
      if (!response.ok) {
        throw new ApiError(
          HTTP_STATUS.BAD_GATEWAY,
          `Asterisk ${hold ? 'hold' : 'resume'} failed (${response.status})`
        );
      }
      return { onHold: hold, status: hold ? CALL_STATUS.ON_HOLD : CALL_STATUS.CONNECTED };
    } finally {
      clearTimeout(timeout);
    }
  }

  async getCallDetails(providerCallSid, asteriskConfig = null) {
    const ariBaseUrl = (asteriskConfig?.ariBaseUrl || env.asterisk.ariBaseUrl || '').replace(/\/$/, '');
    const ariUsername = asteriskConfig?.ariUsername || env.asterisk.ariUsername || '';
    const ariPassword = asteriskConfig?.ariPassword || env.asterisk.ariPassword || '';

    if (!ariBaseUrl || !ariUsername || !ariPassword) {
      throw new ApiError(
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        'Asterisk ARI is not configured'
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    try {
      const response = await fetch(
        `${ariBaseUrl}/ari/channels/${encodeURIComponent(providerCallSid)}`,
        {
          method: 'GET',
          headers: {
            Authorization: this.buildBasicAuthHeader(ariUsername, ariPassword),
          },
          signal: controller.signal,
        }
      );

      if (response.status === 404) {
        return {
          provider: this.name,
          isSimulated: false,
          providerCallSid,
          status: CALL_STATUS.COMPLETED,
          durationSeconds: 0,
          recordingUrl: null,
        };
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new ApiError(
          HTTP_STATUS.BAD_GATEWAY,
          `Asterisk ARI channel lookup failed (${response.status})`
        );
      }

      const mapped = ASTERISK_STATUS_MAP[String(data.state || '').toLowerCase()] || CALL_STATUS.INITIATED;
      return {
        provider: this.name,
        isSimulated: false,
        providerCallSid,
        status: mapped,
        durationSeconds: 0,
        recordingUrl: null,
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  processCallStatus(payload = {}) {
    const rawStatus = String(payload.status || payload.Status || payload.state || '').toLowerCase();
    const mappedStatus = ASTERISK_STATUS_MAP[rawStatus];
    if (!mappedStatus) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `Unsupported Asterisk call status: '${rawStatus}'`
      );
    }

    const providerCallSid = payload.providerCallSid || payload.CallSid || payload.channelId;
    if (!providerCallSid) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Asterisk event payload missing CallSid or channelId'
      );
    }

    const recordingUrl = payload.RecordingUrl || payload.recordingPath || null;
    return {
      provider: this.name,
      isSimulated: false,
      providerCallSid,
      status: mappedStatus,
      durationSeconds: Number(payload.durationSeconds || payload.Duration || 0),
      recordingSid: payload.RecordingSid || (recordingUrl ? `${providerCallSid}_ASTREC` : null),
      recordingSourceRef: recordingUrl,
      recordingStatus: recordingUrl ? RECORDING_STATUS.AVAILABLE : null,
      failureReason: payload.Reason || payload.failureReason || null,
      eventKey: payload.eventKey || `asterisk:${providerCallSid}:${rawStatus}:${payload.timestamp || ''}`,
    };
  }

  async getRecordingDetails(providerCallSid) {
    return {
      provider: this.name,
      isSimulated: false,
      providerCallSid,
      providerRecordingSid: null,
      sourceRef: null,
      durationSeconds: 0,
      status: RECORDING_STATUS.PENDING,
    };
  }

  verifyWebhookSignature(req) {
    const secret = env.asterisk.webhookSecret;
    if (!secret) {
      return false;
    }

    const headerSecret = req.headers?.['x-asterisk-webhook-secret'];
    if (headerSecret) {
      const a = Buffer.from(String(headerSecret), 'utf8');
      const b = Buffer.from(String(secret), 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    }

    const signature = req.headers?.['x-asterisk-signature'];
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
