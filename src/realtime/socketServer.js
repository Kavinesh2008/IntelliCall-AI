import jwt from 'jsonwebtoken';
import { WebSocketServer } from 'ws';
import { env } from '../config/env.js';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { User } from '../models/User.model.js';

let wssInstance = null;

const userSockets = new Map(); // userId -> Set<ws>
const orgSockets = new Map(); // organizationId -> Set<ws>
const branchSockets = new Map(); // branchId -> Set<ws>
const teamSockets = new Map(); // teamId -> Set<ws>

const addToRoom = (roomMap, key, ws) => {
  if (!key) return;
  const k = String(key);
  if (!roomMap.has(k)) {
    roomMap.set(k, new Set());
  }
  roomMap.get(k).add(ws);
};

const removeFromRoom = (roomMap, key, ws) => {
  if (!key) return;
  const k = String(key);
  const set = roomMap.get(k);
  if (!set) return;
  set.delete(ws);
  if (set.size === 0) {
    roomMap.delete(k);
  }
};

const extractTokenFromRequest = (req) => {
  const authHeader = req.headers?.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    return url.searchParams.get('token') || '';
  } catch {
    return '';
  }
};

const sendJson = (ws, event, data) => {
  if (!ws || ws.readyState !== 1) return false;
  try {
    ws.send(JSON.stringify({ event, data, timestamp: new Date().toISOString() }));
    return true;
  } catch {
    return false;
  }
};

const broadcastToRoom = (roomMap, key, event, data) => {
  if (!key) return 0;
  const sockets = roomMap.get(String(key));
  if (!sockets || sockets.size === 0) return 0;
  let delivered = 0;
  for (const ws of sockets) {
    if (sendJson(ws, event, data)) {
      delivered += 1;
    }
  }
  return delivered;
};

export const emitToUser = (userId, event, data) =>
  broadcastToRoom(userSockets, userId, event, data);

export const emitToTeam = (teamId, event, data) =>
  broadcastToRoom(teamSockets, teamId, event, data);

export const emitToBranch = (branchId, event, data) =>
  broadcastToRoom(branchSockets, branchId, event, data);

export const emitToOrganization = (organizationId, event, data) =>
  broadcastToRoom(orgSockets, organizationId, event, data);

export const getWebSocketStats = () => ({
  activeConnections: wssInstance ? wssInstance.clients.size : 0,
  authenticatedUsers: userSockets.size,
  organizationsOnline: orgSockets.size,
});

export const initWebSocketServer = (httpServer) => {
  if (wssInstance) {
    return wssInstance;
  }

  wssInstance = new WebSocketServer({
    server: httpServer,
    path: '/ws',
  });

  wssInstance.on('connection', async (ws, req) => {
    try {
      const token = extractTokenFromRequest(req);
      if (!token || !env.jwtSecret) {
        ws.close(4401, 'Authentication token required');
        return;
      }

      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.sub || decoded.id).select(
        '_id fullName email role status tokenVersion organizationId branchId teamId extensionNumber'
      );

      if (
        !user ||
        user.status !== ACCOUNT_STATUS.ACTIVE ||
        user.tokenVersion !== decoded.tokenVersion
      ) {
        ws.close(4401, 'Session invalid or inactive');
        return;
      }

      ws.ctx = {
        userId: user._id.toString(),
        fullName: user.fullName,
        role: user.role,
        organizationId: user.organizationId ? user.organizationId.toString() : null,
        branchId: user.branchId ? user.branchId.toString() : null,
        teamId: user.teamId ? user.teamId.toString() : null,
        extensionNumber: user.extensionNumber || null,
      };
      ws.isAlive = true;

      addToRoom(userSockets, ws.ctx.userId, ws);
      addToRoom(orgSockets, ws.ctx.organizationId, ws);
      addToRoom(branchSockets, ws.ctx.branchId, ws);
      addToRoom(teamSockets, ws.ctx.teamId, ws);

      sendJson(ws, 'ws:connected', {
        userId: ws.ctx.userId,
        extensionNumber: ws.ctx.extensionNumber,
      });

      ws.on('pong', () => {
        ws.isAlive = true;
      });

      ws.on('message', (rawBuffer) => {
        try {
          const parsed = JSON.parse(rawBuffer.toString('utf8'));
          if (parsed?.event === 'ping') {
            sendJson(ws, 'pong', { ok: true });
            return;
          }

          // Tenant-isolated WebRTC / internal call signaling relay
          if (
            parsed?.event &&
            typeof parsed.event === 'string' &&
            parsed.event.startsWith('webrtc:') &&
            parsed?.targetUserId &&
            ws.ctx?.organizationId
          ) {
            const targetSockets = userSockets.get(String(parsed.targetUserId));
            if (!targetSockets) return;
            for (const targetWs of targetSockets) {
              if (targetWs.ctx?.organizationId === ws.ctx.organizationId) {
                sendJson(targetWs, parsed.event, {
                  ...(parsed.data || {}),
                  fromUserId: ws.ctx.userId,
                  fromName: ws.ctx.fullName,
                  fromExtension: ws.ctx.extensionNumber,
                });
              }
            }
          }
        } catch {
          // Ignore malformed JSON frames cleanly
        }
      });

      ws.on('close', () => {
        if (!ws.ctx) return;
        removeFromRoom(userSockets, ws.ctx.userId, ws);
        removeFromRoom(orgSockets, ws.ctx.organizationId, ws);
        removeFromRoom(branchSockets, ws.ctx.branchId, ws);
        removeFromRoom(teamSockets, ws.ctx.teamId, ws);
      });
    } catch {
      ws.close(4401, 'Invalid authentication token');
    }
  });

  const heartbeatInterval = setInterval(() => {
    if (!wssInstance) return;
    for (const ws of wssInstance.clients) {
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30000);

  wssInstance.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  return wssInstance;
};

export const closeWebSocketServer = async () => {
  if (!wssInstance) return;
  const instance = wssInstance;
  wssInstance = null;
  for (const client of instance.clients) {
    client.terminate();
  }
  await new Promise((resolve) => instance.close(resolve));
};
