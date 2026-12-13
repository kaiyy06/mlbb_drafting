import { DraftError, type DraftState } from '@mlbb/engine';
import { describe, expect, it } from 'vitest';
import { RoomError, RoomManager } from '../src/rooms';

const HEROES = Array.from({ length: 30 }, (_, i) => `hero-${i}`);

function setup(options: { idleTimeoutMs?: number; maxRooms?: number } = {}) {
  let now = 1_000_000;
  const manager = new RoomManager({ heroPool: HEROES, now: () => now, random: () => 0, ...options });
  return {
    manager,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

describe('RoomManager', () => {
  it('creates rooms with a readable code and a secret admin key', () => {
    const { manager } = setup();
    const room = manager.create();
    expect(room.roomId).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(room.adminKey.length).toBeGreaterThanOrEqual(32);
    expect(room.state.phase).toBe('setup');
    expect(manager.size).toBe(1);
  });

  it('accepts commands only with the right admin key', () => {
    const { manager } = setup();
    const { roomId, adminKey } = manager.create();
    expect(manager.execute(roomId, adminKey, { type: 'start' }).phase).toBe('drafting');
    expect(() => manager.execute(roomId, 'wrong-key', { type: 'pause' })).toThrow(RoomError);
    expect(() => manager.execute(roomId, undefined, { type: 'pause' })).toThrow(RoomError);
  });

  it('treats room codes case-insensitively', () => {
    const { manager } = setup();
    const { roomId, adminKey } = manager.create();
    expect(manager.has(roomId.toLowerCase())).toBe(true);
    expect(manager.isAdmin(roomId.toLowerCase(), adminKey)).toBe(true);
  });

  it('passes engine errors through to the caller', () => {
    const { manager } = setup();
    const { roomId, adminKey } = manager.create();
    expect(() => manager.execute(roomId, adminKey, { type: 'select', heroId: 'hero-0' })).toThrow(DraftError);
  });

  it('throws ROOM_NOT_FOUND for unknown rooms', () => {
    const { manager } = setup();
    try {
      manager.getState('NOPE00');
      throw new Error('expected an error');
    } catch (error) {
      expect(error).toBeInstanceOf(RoomError);
      expect((error as RoomError).code).toBe('ROOM_NOT_FOUND');
    }
  });

  it('notifies subscribers of commands and timer events', () => {
    const { manager, advance } = setup();
    const { roomId, adminKey } = manager.create();
    const seen: DraftState[] = [];
    const unsubscribe = manager.subscribe(roomId, (state) => seen.push(state));

    manager.execute(roomId, adminKey, { type: 'start' });
    advance(50_000);
    manager.tickAll();

    expect(seen).toHaveLength(2);
    expect(seen[1]?.bans.blue[0]).toBeNull();
    expect(seen[1]?.log[0]).toMatchObject({ auto: true });

    unsubscribe();
    manager.execute(roomId, adminKey, { type: 'pause' });
    expect(seen).toHaveLength(2);
  });

  it('does not notify when a tick changes nothing', () => {
    const { manager, advance } = setup();
    const { roomId, adminKey } = manager.create();
    manager.execute(roomId, adminKey, { type: 'start' });
    let calls = 0;
    manager.subscribe(roomId, () => calls++);
    advance(1_000);
    manager.tickAll();
    expect(calls).toBe(0);
  });

  it('removes idle rooms without connections but keeps watched ones', () => {
    const { manager, advance } = setup({ idleTimeoutMs: 1_000 });
    const idle = manager.create();
    const watched = manager.create();
    manager.subscribe(watched.roomId, () => {});
    advance(5_000);
    manager.tickAll();
    expect(manager.has(idle.roomId)).toBe(false);
    expect(manager.has(watched.roomId)).toBe(true);
  });

  it('enforces the room limit', () => {
    const { manager } = setup({ maxRooms: 1 });
    manager.create();
    expect(() => manager.create()).toThrow(RoomError);
  });
});
