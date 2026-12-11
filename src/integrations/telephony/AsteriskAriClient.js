import WebSocket from 'ws';
import { env } from '../../config/env.js';
import { CALL_STATUS } from '../../constants/call.js';
import { Call } from '../../models/Call.model.js';
import { applyCallStatusUpdate } from '../../services/call.service.js';

let ariSocket = null;
let reconnectTimer = null;
let stopped = false;

const ariState = {
  connected: false,
  lastConnectedAt: null,
  lastError: null,
};

export const getAriClientStatus = () => ({
  connected: ariState.connected,
  lastConnectedAt: ariState.lastConnectedAt,
  lastError: ariState.lastError,
  ariAppName: env.asterisk.ariAppName || 'intellicall-stasis',
});

const mapAriEventToCallStatus = (event) => {
  const type = event?.type;
  const channelState = String(event?.channel?.state || '').toLowerCase();

  if (type === 'ChannelStateChange') {
    if (channelState === 'ring' || channelState === 'ringing') return CALL_STATUS.RINGING;
    if (channelState === 'up') return CALL_STATUS.ANSWERED;
  }

  if (type === 'Dial') {
    const dialStatus = String(event?.dialstatus || '').toUpperCase();
    if (dialStatus === 'RINGING') return CALL_STATUS.RINGING;
    if (dialStatus === 'ANSWER') return CALL_STATUS.ANSWERED;
    if (dialStatus === 'BUSY') return CALL_STATUS.BUSY;
    if (dialStatus === 'NOANSWER') return CALL_STATUS.NO_ANSWER;
    if (dialStatus === 'CANCEL') return CALL_STATUS.CANCELLED;
    if (dialStatus === 'CONGESTION' || dialStatus === 'CHANUNAVAIL') return CALL_STATUS.FAILED;
  }

  if (type === 'ChannelDestroyed') {
    const cause = Number(event?.cause ?? 16);
    if (cause === 17) return CALL_STATUS.BUSY;
    if (cause === 19 || cause === 18) return CALL_STATUS.NO_ANSWER;
    if (cause === 16) return CALL_STATUS.COMPLETED;
    return CALL_STATUS.FAILED;
  }

  return null;
};

const handleAriMessage = async (raw) => {
  let event;
  try {
    event = JSON.parse(String(raw));
  } catch {
    return;
  }

  const channelId = event?.channel?.id || event?.peer?.id;
  if (!channelId) return;

  const mappedStatus = mapAriEventToCallStatus(event);
  if (!mappedStatus) return;

  const call = await Call.findOne({ providerCallSid: channelId });
  if (!call) return;

  const durationSeconds =
    mappedStatus === CALL_STATUS.COMPLETED && call.answeredAt
      ? Math.max(1, Math.round((Date.now() - new Date(call.answeredAt).getTime()) / 1000))
      : call.durationSeconds || 0;

  await applyCallStatusUpdate({
    call,
    status: mappedStatus,
    durationSeconds,
    failureReason:
      mappedStatus === CALL_STATUS.FAILED ? event?.cause_txt || 'Asterisk channel failed' : null,
    eventKey: `ari:${channelId}:${event.type}:${mappedStatus}:${event.timestamp || Date.now()}`,
  });
};

export const startAsteriskAriListener = () => {
  stopped = false;
  if (env.telephonyProvider !== 'asterisk') {
    return;
  }

  const { ariBaseUrl, ariUsername, ariPassword, ariAppName } = env.asterisk;
  if (!ariBaseUrl || !ariUsername || !ariPassword) {
    ariState.lastError = 'Asterisk ARI credentials are not configured';
    return;
  }

  const wsBase = ariBaseUrl
    .replace(/^http:/i, 'ws:')
    .replace(/^https:/i, 'wss:')
    .replace(/\/$/, '');

  const appName = encodeURIComponent(ariAppName || 'intellicall-stasis');
  const apiKey = encodeURIComponent(`${ariUsername}:${ariPassword}`);
  const wsUrl = `${wsBase}/ari/events?app=${appName}&api_key=${apiKey}&subscribeAll=true`;

  try {
    ariSocket = new WebSocket(wsUrl);

    ariSocket.on('open', () => {
      ariState.connected = true;
      ariState.lastConnectedAt = new Date().toISOString();
      ariState.lastError = null;
      console.info(`[ASTERISK_ARI] Event WebSocket connected (app=${ariAppName || 'intellicall-stasis'})`);
    });

    ariSocket.on('message', (data) => {
      void handleAriMessage(data).catch((err) => {
        console.error('[ASTERISK_ARI] Event handling error:', err.message);
      });
    });

    ariSocket.on('error', (err) => {
      ariState.connected = false;
      ariState.lastError = err.message;
      console.warn('[ASTERISK_ARI] WebSocket error:', err.message);
    });

    ariSocket.on('close', () => {
      ariState.connected = false;
      ariSocket = null;
      if (!stopped) {
        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(() => startAsteriskAriListener(), 10000);
      }
    });
  } catch (err) {
    ariState.connected = false;
    ariState.lastError = err.message;
  }
};

export const stopAsteriskAriListener = () => {
  stopped = true;
  clearTimeout(reconnectTimer);
  reconnectTimer = null;
  if (ariSocket) {
    try {
      ariSocket.close();
    } catch {
      // Ignore close error
    }
    ariSocket = null;
  }
  ariState.connected = false;
};
