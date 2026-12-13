import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import {
  applyCommand,
  createDraft,
  tick,
  type DraftCommand,
  type DraftState,
  type HeroId,
} from '@mlbb/engine';

export type RoomListener = (state: DraftState) => void;

export type RoomErrorCode = 'ROOM_NOT_FOUND' | 'FORBIDDEN' | 'ROOM_LIMIT';

export class RoomError extends Error {
  readonly code: RoomErrorCode;

  constructor(code: RoomErrorCode, message: string) {
    super(message);
    this.name = 'RoomError';
    this.code = code;
  }
}

export interface RoomManagerOptions {
  heroPool: readonly HeroId[];
  now?: () => number;
  random?: () => number;
  /** Rooms with no connections and no activity for this long are removed. Default 12 hours. */
  idleTimeoutMs?: number;
  maxRooms?: number;
}

interface Room {
  id: string;
  adminKey: Buffer;
  state: DraftState;
  listeners: Set<RoomListener>;
  lastActivity: number;
}

export interface CreatedRoom {
  roomId: string;
  adminKey: string;
  state: DraftState;
}

/** Unambiguous characters so room codes are easy to read out on stream. */
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_ID_LENGTH = 6;

export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly idleTimeoutMs: number;
  private readonly maxRooms: number;

  constructor(private readonly options: RoomManagerOptions) {
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
    this.idleTimeoutMs = options.idleTimeoutMs ?? 12 * 60 * 60 * 1000;
    this.maxRooms = options.maxRooms ?? 500;
  }

  get size(): number {
    return this.rooms.size;
  }

  create(): CreatedRoom {
    if (this.rooms.size >= this.maxRooms) {
      throw new RoomError('ROOM_LIMIT', 'The server has reached its room limit. Try again later.');
    }
    const roomId = this.newRoomId();
    const adminKey = randomBytes(24).toString('base64url');
    const state = createDraft({ heroPool: this.options.heroPool });
    this.rooms.set(roomId, {
      id: roomId,
      adminKey: Buffer.from(adminKey),
      state,
      listeners: new Set(),
      lastActivity: this.now(),
    });
    return { roomId, adminKey, state };
  }

  has(roomId: string): boolean {
    return this.rooms.has(normalizeRoomId(roomId));
  }

  getState(roomId: string): DraftState {
    return this.requireRoom(roomId).state;
  }

  isAdmin(roomId: string, adminKey: string | undefined): boolean {
    if (!adminKey) return false;
    const room = this.rooms.get(normalizeRoomId(roomId));
    if (!room) return false;
    const given = Buffer.from(adminKey);
    return given.length === room.adminKey.length && timingSafeEqual(given, room.adminKey);
  }

  /** Runs an admin command. Throws RoomError or DraftError when it is rejected. */
  execute(roomId: string, adminKey: string | undefined, command: DraftCommand): DraftState {
    const room = this.requireRoom(roomId);
    if (!this.isAdmin(room.id, adminKey)) {
      throw new RoomError('FORBIDDEN', 'Only the room admin can change the draft.');
    }
    const next = applyCommand(room.state, command, { now: this.now(), random: this.random });
    this.update(room, next);
    return next;
  }

  /** Subscribes to state changes; returns an unsubscribe function. */
  subscribe(roomId: string, listener: RoomListener): () => void {
    const room = this.requireRoom(roomId);
    room.listeners.add(listener);
    room.lastActivity = this.now();
    return () => {
      room.listeners.delete(listener);
      room.lastActivity = this.now();
    };
  }

  /** Advances every room's timers and removes idle rooms. Call this on a short interval. */
  tickAll(): void {
    const now = this.now();
    for (const room of this.rooms.values()) {
      const next = tick(room.state, { now, random: this.random });
      if (next !== room.state) {
        this.update(room, next);
      } else if (room.listeners.size === 0 && now - room.lastActivity > this.idleTimeoutMs) {
        this.rooms.delete(room.id);
      }
    }
  }

  private update(room: Room, next: DraftState): void {
    room.state = next;
    room.lastActivity = this.now();
    for (const listener of room.listeners) {
      try {
        listener(next);
      } catch (error) {
        console.error(`Room ${room.id}: listener failed`, error);
      }
    }
  }

  private requireRoom(roomId: string): Room {
    const room = this.rooms.get(normalizeRoomId(roomId));
    if (!room) {
      throw new RoomError('ROOM_NOT_FOUND', `Room ${roomId} does not exist or has expired.`);
    }
    return room;
  }

  private newRoomId(): string {
    for (;;) {
      let id = '';
      for (let i = 0; i < ROOM_ID_LENGTH; i++) {
        id += ROOM_ALPHABET.charAt(randomInt(ROOM_ALPHABET.length));
      }
      if (!this.rooms.has(id)) return id;
    }
  }
}

export function normalizeRoomId(roomId: string): string {
  return roomId.trim().toUpperCase();
}
