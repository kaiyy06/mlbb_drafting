import { createServer } from 'node:http';
import { HERO_IDS } from '@mlbb/heroes';
import { createHttpHandler } from './http';
import { RoomManager } from './rooms';
import { attachWebSocket } from './ws';

const TICK_MS = 250;

const port = Number(process.env.PORT ?? 8787);
const corsOrigin = process.env.CORS_ORIGIN?.trim() || undefined;

const rooms = new RoomManager({ heroPool: HERO_IDS });
const server = createServer(createHttpHandler({ rooms, corsOrigin }));
const wss = attachWebSocket(server, rooms);
const ticker = setInterval(() => rooms.tickAll(), TICK_MS);

server.listen(port, () => {
  console.log(`Draft server listening on http://localhost:${port}`);
});

function shutdown(signal: string): void {
  console.log(`${signal} received, shutting down`);
  clearInterval(ticker);
  for (const client of wss.clients) client.close(1001, 'Server shutting down');
  wss.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
