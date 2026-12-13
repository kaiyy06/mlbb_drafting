import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  availableHeroes,
  createDraft,
  currentStep,
  displaySeconds,
  DraftError,
  isRevealing,
  remainingMs,
  tick,
  type DraftCommand,
  type DraftState,
} from '../src';

const HEROES = Array.from({ length: 30 }, (_, i) => `hero-${i}`);
const T0 = 1_000_000;

function run(state: DraftState, command: DraftCommand, now = T0, random?: () => number): DraftState {
  return applyCommand(state, command, { now, random });
}

function started(config?: Parameters<typeof createDraft>[0]['config']): DraftState {
  return run(createDraft({ heroPool: HEROES, config }), { type: 'start' });
}

/** Plays every step with the next unused hero in pool order. */
function playAll(state: DraftState, now = T0): DraftState {
  let next = state;
  while (next.phase === 'drafting') {
    next = run(next, { type: 'select', heroId: availableHeroes(next)[0]! }, now);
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

describe('createDraft', () => {
  it('starts in setup with the 10Ban tournament defaults', () => {
    const draft = createDraft({ heroPool: HEROES });
    expect(draft.phase).toBe('setup');
    expect(draft.config).toMatchObject({ banFormat: 10, turnSeconds: 50, revealSeconds: 2, preparationSeconds: 30 });
    expect(draft.sequence).toHaveLength(20);
    expect(draft.bans.blue).toEqual([null, null, null, null, null]);
    expect(draft.picks.red).toEqual([null, null, null, null, null]);
    expect(draft.revision).toBe(0);
  });

  it('removes duplicate and blank hero ids', () => {
    const draft = createDraft({ heroPool: [...HEROES, 'hero-1', '  ', ''] });
    expect(draft.heroPool).toEqual(HEROES);
  });

  it('rejects a hero pool too small to fill every step', () => {
    expectDraftError(() => createDraft({ heroPool: HEROES.slice(0, 19) }), 'INVALID_CONFIG');
  });

  it('rejects out-of-range timers', () => {
    expectDraftError(() => createDraft({ heroPool: HEROES, config: { turnSeconds: 5 } }), 'INVALID_CONFIG');
    expectDraftError(() => createDraft({ heroPool: HEROES, config: { turnSeconds: 12.5 } }), 'INVALID_CONFIG');
  });
});

describe('configure', () => {
  it('switches to 6Ban and resizes the ban slots', () => {
    const draft = run(createDraft({ heroPool: HEROES }), { type: 'configure', config: { banFormat: 6 } });
    expect(draft.sequence).toHaveLength(16);
    expect(draft.bans.blue).toHaveLength(3);
    expect(draft.picks.blue).toHaveLength(5);
  });

  it('trims team names and rejects empty ones', () => {
    const draft = run(createDraft({ heroPool: HEROES }), {
      type: 'configure',
      teams: { blue: { name: '  Team Liquid ID ' } },
    });
    expect(draft.teams.blue.name).toBe('Team Liquid ID');
    expectDraftError(
      () => run(draft, { type: 'configure', teams: { red: { name: '   ' } } }),
      'INVALID_CONFIG',
    );
  });

  it('is only allowed before the draft starts', () => {
    expectDraftError(() => run(started(), { type: 'configure', config: { turnSeconds: 30 } }), 'INVALID_PHASE');
  });

  it('swaps team names between sides', () => {
    const draft = run(
      createDraft({ heroPool: HEROES, teams: { blue: { name: 'A' }, red: { name: 'B' } } }),
      { type: 'swapSides' },
    );
    expect(draft.teams.blue.name).toBe('B');
    expect(draft.teams.red.name).toBe('A');
  });
});

describe('drafting', () => {
  it('starts the first turn with the full turn time', () => {
    const draft = started();
    expect(currentStep(draft)).toMatchObject({ index: 0, side: 'blue', kind: 'ban' });
    expect(draft.timer.deadline).toBe(T0 + 50_000);
  });

  it('locks a selection into the current slot and starts the next turn after the reveal', () => {
    const draft = run(started(), { type: 'select', heroId: 'hero-3' }, T0 + 10_000);
    expect(draft.bans.blue[0]).toBe('hero-3');
    expect(currentStep(draft)).toMatchObject({ index: 1, side: 'red', kind: 'ban' });
    expect(draft.timer.deadline).toBe(T0 + 10_000 + 2_000 + 50_000);
    expect(draft.log).toEqual([
      { stepIndex: 0, side: 'blue', kind: 'ban', slot: 0, heroId: 'hero-3', auto: false, at: T0 + 10_000 },
    ]);
  });

  it('does not modify the previous state', () => {
    const before = started();
    const snapshot = JSON.stringify(before);
    run(before, { type: 'select', heroId: 'hero-0' });
    expect(JSON.stringify(before)).toBe(snapshot);
  });

  it('rejects heroes that are already banned or picked, and unknown heroes', () => {
    const draft = run(started(), { type: 'select', heroId: 'hero-0' });
    expectDraftError(() => run(draft, { type: 'select', heroId: 'hero-0' }), 'HERO_UNAVAILABLE');
    expectDraftError(() => run(draft, { type: 'select', heroId: 'not-a-hero' }), 'UNKNOWN_HERO');
  });

  it('rejects selections before the draft starts', () => {
    expectDraftError(
      () => run(createDraft({ heroPool: HEROES }), { type: 'select', heroId: 'hero-0' }),
      'INVALID_PHASE',
    );
  });

  it('fills every ban and pick slot and moves to preparation', () => {
    const draft = playAll(started());
    expect(draft.phase).toBe('preparation');
    expect(draft.bans.blue.every(Boolean)).toBe(true);
    expect(draft.bans.red.every(Boolean)).toBe(true);
    expect(draft.picks.blue.every(Boolean)).toBe(true);
    expect(draft.picks.red.every(Boolean)).toBe(true);
    expect(draft.timer.deadline).toBe(T0 + 2_000 + 30_000);
  });

  it('increments the revision once per command', () => {
    const draft = run(run(started(), { type: 'select', heroId: 'hero-0' }), { type: 'pause' });
    expect(draft.revision).toBe(3);
  });
});

describe('timers', () => {
  it('leaves a ban empty when its time runs out', () => {
    const draft = tick(started(), { now: T0 + 50_000 });
    expect(draft.bans.blue[0]).toBeNull();
    expect(draft.log[0]).toMatchObject({ heroId: null, auto: true });
    expect(currentStep(draft)?.index).toBe(1);
  });

  it('picks a random available hero when a pick runs out of time', () => {
    let draft = started();
    for (let i = 0; i < 6; i++) draft = run(draft, { type: 'select', heroId: `hero-${i}` });
    draft = tick(draft, { now: T0 + 60_000, random: () => 0 });
    expect(draft.picks.blue[0]).toBe('hero-6');
    expect(draft.log.at(-1)).toMatchObject({ kind: 'pick', auto: true });
  });

  it('keeps waiting at zero when timeout behavior is "wait"', () => {
    const draft = started({ timeoutBehavior: 'wait' });
    expect(tick(draft, { now: T0 + 90_000 })).toBe(draft);
    expect(displaySeconds(draft, T0 + 90_000)).toBe(0);
  });

  it('returns the same object when nothing is due', () => {
    const draft = started();
    expect(tick(draft, { now: T0 + 1_000 })).toBe(draft);
    const setup = createDraft({ heroPool: HEROES });
    expect(tick(setup, { now: T0 + 999_999 })).toBe(setup);
  });

  it('completes the draft when preparation ends', () => {
    const draft = playAll(started());
    const done = tick(draft, { now: T0 + 32_000 });
    expect(done.phase).toBe('complete');
    expect(done.timer).toEqual({ deadline: null, pausedRemainingMs: null });
  });

  it('pauses and resumes with the remaining time kept', () => {
    const paused = run(started(), { type: 'pause' }, T0 + 20_000);
    expect(remainingMs(paused, T0 + 99_000)).toBe(30_000);
    expect(tick(paused, { now: T0 + 99_000 })).toBe(paused);
    expectDraftError(() => run(paused, { type: 'pause' }), 'ALREADY_PAUSED');

    const resumed = run(paused, { type: 'resume' }, T0 + 100_000);
    expect(resumed.timer.deadline).toBe(T0 + 130_000);
    expectDraftError(() => run(resumed, { type: 'resume' }), 'NOT_PAUSED');
  });

  it('keeps the timer paused when the admin selects while paused', () => {
    const paused = run(started(), { type: 'pause' }, T0 + 20_000);
    const next = run(paused, { type: 'select', heroId: 'hero-0' }, T0 + 25_000);
    expect(next.timer).toEqual({ deadline: null, pausedRemainingMs: 52_000 });
  });

  it('hides the reveal time from the displayed countdown', () => {
    const draft = run(started(), { type: 'select', heroId: 'hero-0' }, T0);
    expect(displaySeconds(draft, T0 + 500)).toBe(50);
    expect(isRevealing(draft, T0 + 500)).toBe(true);
    expect(isRevealing(draft, T0 + 2_000)).toBe(false);
    expect(displaySeconds(draft, T0 + 12_000)).toBe(40);
  });
});

describe('undo', () => {
  it('clears the last selection and returns to that turn with a fresh timer', () => {
    const draft = run(run(started(), { type: 'select', heroId: 'hero-0' }), { type: 'undo' }, T0 + 5_000);
    expect(draft.bans.blue[0]).toBeNull();
    expect(draft.log).toHaveLength(0);
    expect(currentStep(draft)?.index).toBe(0);
    expect(draft.timer.deadline).toBe(T0 + 5_000 + 50_000);
  });

  it('reopens the final pick from preparation', () => {
    const draft = run(playAll(started()), { type: 'undo' });
    expect(draft.phase).toBe('drafting');
    expect(currentStep(draft)).toMatchObject({ index: 19, side: 'blue', kind: 'pick' });
    expect(draft.picks.blue[4]).toBeNull();
  });

  it('frees the right slot after heroes were traded', () => {
    let draft = playAll(started());
    const original = [...draft.picks.blue];
    draft = run(draft, { type: 'swap', side: 'blue', from: 0, to: 4 });
    draft = run(draft, { type: 'undo' });
    // The last pick (originally slot 4) is removed; the traded hero returns to slot 0.
    expect(draft.picks.blue).toEqual([original[0], original[1], original[2], original[3], null]);
    expect(currentStep(draft)?.slot).toBe(4);
  });

  it('fails when nothing has been selected', () => {
    expectDraftError(() => run(started(), { type: 'undo' }), 'NOTHING_TO_UNDO');
  });
});

describe('preparation and reset', () => {
  it('trades heroes within a team during preparation only', () => {
    const prep = playAll(started());
    const swapped = run(prep, { type: 'swap', side: 'red', from: 1, to: 3 });
    expect(swapped.picks.red[1]).toBe(prep.picks.red[3]);
    expect(swapped.picks.red[3]).toBe(prep.picks.red[1]);
    expectDraftError(() => run(prep, { type: 'swap', side: 'red', from: 0, to: 5 }), 'INVALID_SLOT');
    expectDraftError(() => run(started(), { type: 'swap', side: 'red', from: 0, to: 1 }), 'INVALID_PHASE');
  });

  it('finishes preparation early on request', () => {
    expect(run(playAll(started()), { type: 'finish' }).phase).toBe('complete');
  });

  it('resets to setup and keeps settings and teams', () => {
    const configured = run(createDraft({ heroPool: HEROES }), {
      type: 'configure',
      config: { turnSeconds: 30 },
      teams: { red: { name: 'RRQ' } },
    });
    const played = playAll(run(configured, { type: 'start' }));
    const reset = run(played, { type: 'reset' });
    expect(reset.phase).toBe('setup');
    expect(reset.log).toEqual([]);
    expect(reset.picks.blue.every((hero) => hero === null)).toBe(true);
    expect(reset.config.turnSeconds).toBe(30);
    expect(reset.teams.red.name).toBe('RRQ');
  });
});
