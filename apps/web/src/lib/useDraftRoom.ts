import type { ClientMessage, ClientRole, DraftCommand, DraftState, ServerMessage } from '@mlbb/engine';
import { useCallback, useEffect, useRef, useState } from 'react';
import { socketUrl } from './api';

export type ConnectionStatus = 'connecting' | 'open' | 'reconnecting' | 'failed';

export class CommandError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'CommandError';
    this.code = code;
  }
}

interface PendingCommand {
  resolve: () => void;
  reject: (error: Error) => void;
}

/** Errors after which reconnecting would not help. */
const FATAL_CODES = new Set(['ROOM_NOT_FOUND', 'FORBIDDEN']);
const COMMAND_TIMEOUT_MS = 10_000;

export interface DraftRoom {
  state: DraftState | null;
  role: ClientRole | null;
  status: ConnectionStatus;
  /** Set when the room cannot be joined at all (missing room, bad admin key). */
  fatalError: string | null;
  /** Server time minus local time, in milliseconds. */
  clockOffset: number;
  send: (command: DraftCommand) => Promise<void>;
}

/** Keeps a WebSocket connection to a draft room, reconnecting with backoff. */
export function useDraftRoom(roomId: string, adminKey?: string): DraftRoom {
  const [state, setState] = useState<DraftState | null>(null);
  const [role, setRole] = useState<ClientRole | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const socketRef = useRef<WebSocket | null>(null);
  const pendingRef = useRef(new Map<string, PendingCommand>());
  const counterRef = useRef(0);

  useEffect(() => {
    let disposed = false;
    let fatal = false;
    let attempt = 0;
    let retryTimer: number | undefined;
    const pending = pendingRef.current;

    // Ignore small jitter so the countdown does not restart its interval on every message.
    const updateClockOffset = (serverNow: number) => {
      const offset = serverNow - Date.now();
      setClockOffset((previous) => (Math.abs(offset - previous) > 250 ? offset : previous));
    };

    const rejectAll = (reason: string) => {
      for (const command of pending.values()) command.reject(new CommandError('DISCONNECTED', reason));
      pending.clear();
    };

    const connect = () => {
      setStatus(attempt === 0 ? 'connecting' : 'reconnecting');
      const socket = new WebSocket(socketUrl());
      socketRef.current = socket;

      socket.onopen = () => {
        attempt = 0;
        const join: ClientMessage = { type: 'join', roomId, ...(adminKey ? { adminKey } : {}) };
        socket.send(JSON.stringify(join));
      };

      socket.onmessage = (event) => {
        let message: ServerMessage;
        try {
          message = JSON.parse(String(event.data)) as ServerMessage;
        } catch {
          return;
        }
        switch (message.type) {
          case 'joined':
            setRole(message.role);
            setState(message.state);
            updateClockOffset(message.serverNow);
            setFatalError(null);
            setStatus('open');
            break;
          case 'state':
            setState(message.state);
            updateClockOffset(message.serverNow);
            break;
          case 'ack':
            pending.get(message.requestId)?.resolve();
            pending.delete(message.requestId);
            break;
          case 'error':
            if (message.requestId) {
              pending.get(message.requestId)?.reject(new CommandError(message.code, message.message));
              pending.delete(message.requestId);
            } else if (FATAL_CODES.has(message.code)) {
              fatal = true;
              setFatalError(message.message);
              setStatus('failed');
            }
            break;
        }
      };

      socket.onclose = () => {
        if (socketRef.current === socket) socketRef.current = null;
        rejectAll('The connection to the draft server was lost.');
        if (disposed || fatal) return;
        attempt += 1;
        setStatus('reconnecting');
        retryTimer = window.setTimeout(connect, Math.min(10_000, 500 * 2 ** attempt));
      };
    };

    connect();

    return () => {
      disposed = true;
      window.clearTimeout(retryTimer);
      socketRef.current?.close();
      socketRef.current = null;
      rejectAll('The page stopped listening to this room.');
    };
  }, [roomId, adminKey]);

  const send = useCallback((command: DraftCommand): Promise<void> => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(new CommandError('DISCONNECTED', 'Not connected to the draft server.'));
    }
    counterRef.current += 1;
    const requestId = `${Date.now().toString(36)}-${counterRef.current.toString(36)}`;
    return new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        pendingRef.current.delete(requestId);
        reject(new CommandError('TIMEOUT', 'The draft server did not respond.'));
      }, COMMAND_TIMEOUT_MS);
      pendingRef.current.set(requestId, {
        resolve: () => {
          window.clearTimeout(timer);
          resolve();
        },
        reject: (error) => {
          window.clearTimeout(timer);
          reject(error);
        },
      });
      const message: ClientMessage = { type: 'command', requestId, command };
      socket.send(JSON.stringify(message));
    });
  }, []);

  return { state, role, status, fatalError, clockOffset, send };
}
