import type { Server } from 'node:http';
import { isDraftError, type ClientRole, type ServerMessage } from '@mlbb/engine';
import { WebSocket, WebSocketServer } from 'ws';
import { parseClientMessage } from './protocol';
import { normalizeRoomId, RoomError, type RoomManager } from './rooms';

const JOIN_TIMEOUT_MS = 10_000;
const HEARTBEAT_MS = 30_000;
const MAX_PAYLOAD_BYTES = 64 * 1024;

interface Session {
  roomId: string | null;
  adminKey: string | undefined;
  role: ClientRole;
  unsubscribe: (() => void) | null;
  alive: boolean;
}

/**
 * Attaches the draft WebSocket endpoint at /ws.
 *
 * A client first sends `join` with the room code (plus the admin key for the
 * admin panel). Viewers such as the stream overlay only receive state; admins
 * may also send commands.
 */
export function attachWebSocket(server: Server, rooms: RoomManager): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_PAYLOAD_BYTES });
  const sessions = new Map<WebSocket, Session>();

  wss.on('connection', (socket) => {
    const session: Session = { roomId: null, adminKey: undefined, role: 'viewer', unsubscribe: null, alive: true };
    sessions.set(socket, session);

    const joinTimer = setTimeout(() => {
      if (!session.roomId) {
        send(socket, { type: 'error', code: 'JOIN_TIMEOUT', message: 'No join message received.' });
        socket.close(4000, 'Join timeout');
      }
    }, JOIN_TIMEOUT_MS);

    socket.on('pong', () => {
      session.alive = true;
    });

    socket.on('message', (data, isBinary) => {
      if (isBinary) {
        send(socket, { type: 'error', code: 'BAD_MESSAGE', message: 'Binary messages are not supported.' });
        return;
      }
      const parsed = parseClientMessage(data.toString());
      if (!parsed.ok) {
        send(socket, { type: 'error', code: 'BAD_MESSAGE', message: parsed.error });
        return;
      }
      const message = parsed.message;

      if (message.type === 'join') {
        if (session.roomId) {
          send(socket, { type: 'error', code: 'ALREADY_JOINED', message: 'This connection already joined a room.' });
          return;
        }
        const roomId = normalizeRoomId(message.roomId);
        if (!rooms.has(roomId)) {
          send(socket, { type: 'error', code: 'ROOM_NOT_FOUND', message: `Room ${roomId} does not exist or has expired.` });
          socket.close(4004, 'Room not found');
          return;
        }
        if (message.adminKey !== undefined && !rooms.isAdmin(roomId, message.adminKey)) {
          send(socket, { type: 'error', code: 'FORBIDDEN', message: 'The admin key for this room is not valid.' });
          socket.close(4003, 'Forbidden');
          return;
        }
        clearTimeout(joinTimer);
        session.roomId = roomId;
        session.adminKey = message.adminKey;
        session.role = message.adminKey !== undefined ? 'admin' : 'viewer';
        session.unsubscribe = rooms.subscribe(roomId, (state) => {
          send(socket, { type: 'state', state, serverNow: Date.now() });
        });
        send(socket, {
          type: 'joined',
          roomId,
          role: session.role,
          state: rooms.getState(roomId),
          serverNow: Date.now(),
        });
        return;
      }

      // message.type === 'command'
      if (!session.roomId) {
        send(socket, { type: 'error', requestId: message.requestId, code: 'NOT_JOINED', message: 'Join a room first.' });
        return;
      }
      if (session.role !== 'admin') {
        send(socket, { type: 'error', requestId: message.requestId, code: 'FORBIDDEN', message: 'Only the room admin can change the draft.' });
        return;
      }
      try {
        rooms.execute(session.roomId, session.adminKey, message.command);
        send(socket, { type: 'ack', requestId: message.requestId });
      } catch (error) {
        if (isDraftError(error) || error instanceof RoomError) {
          send(socket, { type: 'error', requestId: message.requestId, code: error.code, message: error.message });
          return;
        }
        console.error('Command failed', error);
        send(socket, { type: 'error', requestId: message.requestId, code: 'INTERNAL', message: 'Something went wrong.' });
      }
    });

    socket.on('close', () => {
      clearTimeout(joinTimer);
      session.unsubscribe?.();
      sessions.delete(socket);
    });

    socket.on('error', (error) => {
      console.error('WebSocket error', error);
    });
  });

  // Drop connections that stopped answering pings (e.g. a closed OBS scene).
  const heartbeat = setInterval(() => {
    for (const [socket, session] of sessions) {
      if (!session.alive) {
        socket.terminate();
        continue;
      }
      session.alive = false;
      socket.ping();
    }
  }, HEARTBEAT_MS);
  wss.on('close', () => clearInterval(heartbeat));

  return wss;
}

function send(socket: WebSocket, message: ServerMessage): void {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}
