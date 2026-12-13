import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  availableHeroes,
  createDraft,
  DraftError,
  heroStats,
  teamTag,
  winRate,
  type DraftCommand,
  type DraftState,
} from '../src';

const HEROES = Array.from({ length: 30 }, (_, i) => `hero-${i}`);
const T0 = 1_000_000;

const run = (state: DraftState, command: DraftCommand) => applyCommand(state, command, { now: T0 });

function playGame(state: DraftState): DraftState {
  let next = run(state, { type: 'start' });
  while (next.phase === 'drafting') {
    next = run(next, { type: 'select', heroId: availableHeroes(next)[0]! });
  }
  return next;
}

function expectDraftError(fn: () => unknown, code: DraftError['code']): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(DraftError);
    expect((error as DraftError).code).toBe(code);
    return;
  }
  throw new Error(`Expected DraftError ${code}`);
}

describe('team and match details', () => {
  it('starts with five empty player names per team and empty match details', () => {
    const draft = createDraft({ heroPool: HEROES });
    expect(draft.teams.blue.players).toEqual(['', '', '', '', '']);
    expect(draft.match).toEqual({ title: '', stage: '', matchLabel: '', mapName: '' });
    expect(draft.gameNumber).toBe(1);
    expect(draft.history).toEqual([]);
  });

  it('updates tag, coach, logo and players, upper-casing the tag', () => {
    const draft = run(createDraft({ heroPool: HEROES }), {
      type: 'configure',
      teams: {
        blue: {
          tag: ' fcon ',
          coach: 'Jina',
          logoUrl: '/assets/logos/fcon.png',
          players: ['NewCold', 'Lucky', 'PS', 'KidX', 'OP'],
        },
      },
      match: { title: 'MPL', stage: 'Grand Finals', matchLabel: 'Match 10', mapName: 'Golden Turret' },
    });
    expect(draft.teams.blue).toMatchObject({ tag: 'FCON', coach: 'Jina', logoUrl: '/assets/logos/fcon.png' });
    expect(draft.teams.blue.players[2]).toBe('PS');
    expect(draft.match.stage).toBe('Grand Finals');
  });

  it('rejects bad logo URLs, wrong player counts and over-long text', () => {
    const draft = createDraft({ heroPool: HEROES });
    for (const logoUrl of ['javascript:alert(1)', '/assets/../secret', 'ftp://x']) {
      expectDraftError(() => run(draft, { type: 'configure', teams: { red: { logoUrl } } }), 'INVALID_CONFIG');
    }
    expectDraftError(
      () => run(draft, { type: 'configure', teams: { red: { players: ['a', 'b'] } } }),
      'INVALID_CONFIG',
    );
    expectDraftError(
      () => run(draft, { type: 'configure', teams: { red: { tag: 'TOOLONG' } } }),
      'INVALID_CONFIG',
    );
    expectDraftError(
      () => run(draft, { type: 'configure', match: { stage: 'x'.repeat(49) } }),
      'INVALID_CONFIG',
    );
  });

  it('allows display details to change mid-draft without touching the picks', () => {
    let draft = run(createDraft({ heroPool: HEROES }), { type: 'start' });
    draft = run(draft, { type: 'select', heroId: 'hero-0' });
    draft = run(draft, {
      type: 'configure',
      match: { mapName: 'Golden Turret' },
      teams: { blue: { coach: 'Jina' } },
    });
    expect(draft.phase).toBe('drafting');
    expect(draft.match.mapName).toBe('Golden Turret');
    expect(draft.teams.blue.coach).toBe('Jina');
    expect(draft.bans.blue[0]).toBe('hero-0');
    expectDraftError(
      () => run(draft, { type: 'configure', config: { turnSeconds: 30 } }),
      'INVALID_PHASE',
    );
  });

  it('swaps every team detail with the sides', () => {
    const draft = run(
      run(createDraft({ heroPool: HEROES }), {
        type: 'configure',
        teams: { blue: { name: 'Falcons', coach: 'Jina', players: ['a', 'b', 'c', 'd', 'e'] } },
      }),
      { type: 'swapSides' },
    );
    expect(draft.teams.red).toMatchObject({ name: 'Falcons', coach: 'Jina' });
    expect(draft.teams.red.players[0]).toBe('a');
  });

  it('derives a short tag from the team name when none is set', () => {
    expect(teamTag({ name: 'Vamos Gaming Rising', tag: '' })).toBe('VGR');
    expect(teamTag({ name: 'Falcons', tag: '' })).toBe('FALC');
    expect(teamTag({ name: 'Falcons', tag: 'FCON' })).toBe('FCON');
  });
});

describe('series', () => {
  it('records the game, clears the draft and the map, and moves to the next game', () => {
    const configured = run(createDraft({ heroPool: HEROES }), {
      type: 'configure',
      match: { mapName: 'Golden Turret', stage: 'Finals' },
    });
    const finished = playGame(configured);
    const next = run(finished, { type: 'nextGame', winner: 'red' });

    expect(next.phase).toBe('setup');
    expect(next.gameNumber).toBe(2);
    expect(next.history).toHaveLength(1);
    expect(next.history[0]).toMatchObject({ gameNumber: 1, winner: 'red' });
    expect(next.history[0]?.picks.blue).toEqual(finished.picks.blue);
    expect(next.picks.blue.every((hero) => hero === null)).toBe(true);
    expect(next.match).toMatchObject({ mapName: '', stage: 'Finals' });
  });

  it('only moves on once the draft is finished', () => {
    expectDraftError(() => run(createDraft({ heroPool: HEROES }), { type: 'nextGame', winner: null }), 'INVALID_PHASE');
  });

  it('keeps the series through a reset and clears it with newSeries', () => {
    const afterGame = run(playGame(createDraft({ heroPool: HEROES })), { type: 'nextGame', winner: null });
    const reset = run(playGame(afterGame), { type: 'reset' });
    expect(reset.history).toHaveLength(1);
    expect(reset.gameNumber).toBe(2);

    const fresh = run(reset, { type: 'newSeries' });
    expect(fresh.history).toEqual([]);
    expect(fresh.gameNumber).toBe(1);
  });
});

describe('heroStats', () => {
  it('counts picks, bans and wins across recorded games', () => {
    let draft = createDraft({ heroPool: HEROES });
    // Both games are played with the same hero order, so the same heroes land in the same slots.
    draft = run(playGame(draft), { type: 'nextGame', winner: 'blue' });
    draft = run(playGame(draft), { type: 'nextGame', winner: null });

    const stats = heroStats(draft.history);
    const blueFirstPick = draft.history[0]!.picks.blue[0]!;
    const redFirstPick = draft.history[0]!.picks.red[0]!;
    const firstBan = draft.history[0]!.bans.blue[0]!;

    expect(stats[blueFirstPick]).toEqual({ picks: 2, bans: 0, wins: 1, decided: 1 });
    expect(stats[redFirstPick]).toEqual({ picks: 2, bans: 0, wins: 0, decided: 1 });
    expect(stats[firstBan]).toMatchObject({ bans: 2, picks: 0 });
    expect(winRate(stats[blueFirstPick])).toBe(1);
    expect(winRate(stats[redFirstPick])).toBe(0);
    expect(winRate(stats[firstBan])).toBeNull();
    expect(winRate(undefined)).toBeNull();
  });
});
