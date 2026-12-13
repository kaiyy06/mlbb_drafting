import type { CreateRoomResponse } from '@mlbb/engine';

/**
 * Base URL of the draft server. Empty means the same origin as the page, which is
 * how the Vite dev proxy and a combined deployment work.
 */
const SERVER_URL = (import.meta.env.VITE_SERVER_URL ?? '').replace(/\/$/, '');

export function httpUrl(path: string): string {
  return `${SERVER_URL}${path}`;
}

export function socketUrl(): string {
  const base = SERVER_URL || window.location.origin;
  return `${base.replace(/^http/, 'ws')}/ws`;
}

export async function createRoom(): Promise<CreateRoomResponse> {
  const response = await fetch(httpUrl('/api/rooms'), { method: 'POST' });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message ?? `Could not create a room (HTTP ${response.status}).`);
  }
  return (await response.json()) as CreateRoomResponse;
}
