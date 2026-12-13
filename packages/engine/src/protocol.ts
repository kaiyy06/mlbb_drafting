import type { DraftCommand, DraftState } from './types';

/** Messages a browser sends to the draft server over WebSocket. */
export type ClientMessage =
  | { type: 'join'; roomId: string; adminKey?: string }
  | { type: 'command'; requestId: string; command: DraftCommand };

export type ClientRole = 'admin' | 'viewer';

/** Messages the draft server sends to browsers. `serverNow` lets clients correct clock drift. */
export type ServerMessage =
  | { type: 'joined'; roomId: string; role: ClientRole; state: DraftState; serverNow: number }
  | { type: 'state'; state: DraftState; serverNow: number }
  | { type: 'ack'; requestId: string }
  | { type: 'error'; requestId?: string; code: string; message: string };

export interface CreateRoomResponse {
  roomId: string;
  adminKey: string;
  state: DraftState;
}

export interface RoomSnapshotResponse {
  state: DraftState;
  serverNow: number;
}
