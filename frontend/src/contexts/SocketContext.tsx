import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { appEnv, isMockDataMode } from '../config/env';
import { tokenStorage } from '../services/api/client';
import { callService } from '../services/calls/callService';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

export interface IncomingCallAlert {
  callId: string;
  callCode: string;
  callCategory?: string;
  direction?: string;
  fromUserId?: string;
  fromName?: string;
  fromExtension?: string;
  toExtension?: string;
  customerNumber?: string;
  customerName?: string;
  isSimulated?: boolean;
}

type SocketEventHandler = (payload: Record<string, unknown>) => void;

interface SocketContextValue {
  connected: boolean;
  incomingCall: IncomingCallAlert | null;
  dismissIncomingCall: () => void;
  acceptIncomingCall: () => Promise<void>;
  rejectIncomingCall: () => Promise<void>;
  sendSignal: (event: string, targetUserId: string, data?: Record<string, unknown>) => void;
  subscribe: (event: string, handler: SocketEventHandler) => () => void;
}

const SocketContext = createContext<SocketContextValue | null>(null);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [connected, setConnected] = useState(false);
  const [incomingCall, setIncomingCall] = useState<IncomingCallAlert | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const listenersRef = useRef<Map<string, Set<SocketEventHandler>>>(new Map());

  const dispatchEvent = useCallback((eventName: string, data: Record<string, unknown>) => {
    const handlers = listenersRef.current.get(eventName);
    if (!handlers) return;
    handlers.forEach((fn) => {
      try {
        fn(data);
      } catch {
        // Isolate subscriber errors
      }
    });
  }, []);

  const subscribe = useCallback((eventName: string, handler: SocketEventHandler) => {
    if (!listenersRef.current.has(eventName)) {
      listenersRef.current.set(eventName, new Set());
    }
    listenersRef.current.get(eventName)!.add(handler);
    return () => {
      listenersRef.current.get(eventName)?.delete(handler);
    };
  }, []);

  const sendSignal = useCallback(
    (event: string, targetUserId: string, data: Record<string, unknown> = {}) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ event, targetUserId, data }));
      }
    },
    []
  );

  useEffect(() => {
    if (!isAuthenticated || isMockDataMode()) {
      setConnected(false);
      return;
    }

    let cancelled = false;
    let attempt = 0;

    const connect = () => {
      const token = tokenStorage.get();
      if (!token || cancelled) return;

      const ws = new WebSocket(`${appEnv.wsUrl}?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) return;
        attempt = 0;
        setConnected(true);
      };

      ws.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(String(msg.data)) as {
            event?: string;
            data?: Record<string, unknown>;
          };
          if (!parsed.event) return;
          const payload = parsed.data || {};
          dispatchEvent(parsed.event, payload);

          if (parsed.event === 'notification:new') {
            const notif = payload.notification as { title?: string; message?: string } | undefined;
            if (notif?.title) {
              showToast({ title: notif.title, description: notif.message || '', variant: 'info' });
            }
          } else if (parsed.event === 'call:incoming') {
            setIncomingCall(payload as unknown as IncomingCallAlert);
          } else if (parsed.event === 'call:status') {
            const status = String(payload.status || '');
            if (['COMPLETED', 'CANCELLED', 'FAILED', 'BUSY', 'NO_ANSWER'].includes(status)) {
              setIncomingCall((prev) =>
                prev && prev.callId === payload.callId ? null : prev
              );
            }
          }
        } catch {
          // Ignore invalid socket frames
        }
      };

      ws.onclose = () => {
        setConnected(false);
        wsRef.current = null;
        if (!cancelled) {
          const delayMs = Math.min(15000, 1500 * 2 ** attempt);
          attempt += 1;
          reconnectTimerRef.current = window.setTimeout(connect, delayMs);
        }
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [isAuthenticated, dispatchEvent, showToast]);

  const dismissIncomingCall = useCallback(() => setIncomingCall(null), []);

  const acceptIncomingCall = useCallback(async () => {
    if (!incomingCall) return;
    try {
      if (incomingCall.callCategory === 'INTERNAL_WEBRTC') {
        await callService.updateInternalStatus(incomingCall.callId, { status: 'ANSWERED' });
      }
      showToast({ title: 'Call accepted', description: incomingCall.callCode, variant: 'success' });
    } catch {
      // Non-blocking fallback
    } finally {
      setIncomingCall(null);
    }
  }, [incomingCall, showToast]);

  const rejectIncomingCall = useCallback(async () => {
    if (!incomingCall) return;
    try {
      if (incomingCall.callCategory === 'INTERNAL_WEBRTC') {
        await callService.updateInternalStatus(incomingCall.callId, { status: 'BUSY' });
      }
      showToast({ title: 'Call declined', description: incomingCall.callCode, variant: 'info' });
    } catch {
      // Non-blocking
    } finally {
      setIncomingCall(null);
    }
  }, [incomingCall, showToast]);

  return (
    <SocketContext.Provider
      value={{
        connected,
        incomingCall,
        dismissIncomingCall,
        acceptIncomingCall,
        rejectIncomingCall,
        sendSignal,
        subscribe,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within SocketProvider');
  return ctx;
};
