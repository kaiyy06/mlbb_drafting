import type { IncomingMessage, ServerResponse } from 'node:http';
import type { CreateRoomResponse, RoomSnapshotResponse } from '@mlbb/engine';
import { RoomError, type RoomManager } from './rooms';

export interface HttpOptions {
  rooms: RoomManager;
  /** Origin allowed for cross-origin API calls; empty for same-origin only. */
  corsOrigin?: string;
}

const ROOM_PATH = /^\/api\/rooms\/([A-Za-z0-9]{1,16})$/;

/** Builds the request handler for the small JSON API next to the WebSocket endpoint. */
export function createHttpHandler({ rooms, corsOrigin }: HttpOptions) {
  return (req: IncomingMessage, res: ServerResponse): void => {
    if (corsOrigin) {
      res.setHeader('Access-Control-Allow-Origin', corsOrigin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Vary', 'Origin');
    }

    const url = new URL(req.url ?? '/', 'http://localhost');
    const method = req.method ?? 'GET';

    if (method === 'OPTIONS') {
      res.writeHead(204).end();
      return;
    }

    try {
      if (method === 'GET' && url.pathname === '/health') {
        sendJson(res, 200, { ok: true, rooms: rooms.size });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/rooms') {
        const created = rooms.create();
        const body: CreateRoomResponse = created;
        sendJson(res, 201, body);
        return;
      }

      const match = ROOM_PATH.exec(url.pathname);
      if (method === 'GET' && match?.[1]) {
        const body: RoomSnapshotResponse = { state: rooms.getState(match[1]), serverNow: Date.now() };
        sendJson(res, 200, body);
        return;
      }

      sendJson(res, 404, { code: 'NOT_FOUND', message: 'Not found.' });
    } catch (error) {
      if (error instanceof RoomError) {
        const status = error.code === 'ROOM_NOT_FOUND' ? 404 : error.code === 'FORBIDDEN' ? 403 : 503;
        sendJson(res, status, { code: error.code, message: error.message });
        return;
      }
      console.error('HTTP request failed', error);
      sendJson(res, 500, { code: 'INTERNAL', message: 'Something went wrong.' });
    }
  };
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}
