import {
  DEFAULT_CONFIG,
  DEFAULT_MATCH,
  DEFAULT_TEAMS,
  normalizeHeroPool,
  resolveConfig,
  resolveMatch,
  resolveTeams,
} from './config';
import { DraftError } from './errors';
import { availableHeroes, currentStep, isPaused, usedHeroes } from './selectors';
import { buildSequence, countSlots } from './sequences';
import type {
  CommandContext,
  DraftCommand,
  DraftConfig,
  DraftPhase,
  DraftState,
  DraftStep,
  HeroId,
  MatchInfo,
  SideSlots,
  TeamsPatch,
} from './types';

export interface CreateDraftOptions {
  heroPool: readonly HeroId[];
  config?: Partial<DraftConfig>;
  teams?: TeamsPatch;
  match?: Partial<MatchInfo>;
}

/** Creates a draft in the setup phase. Throws DraftError when the options are invalid. */
export function createDraft(options: CreateDraftOptions): DraftState {
  const config = resolveConfig(DEFAULT_CONFIG, options.config);
  const sequence = buildSequence(config.banFormat, config.pickOrder);
  return {
    config,
    teams: resolveTeams(DEFAULT_TEAMS, options.teams),
    match: resolveMatch(DEFAULT_MATCH, options.match),
    gameNumber: 1,
    history: [],
    heroPool: normalizeHeroPool(options.heroPool, sequence.length),
    sequence,
    phase: 'setup',
    stepIndex: 0,
    ...emptySlots(sequence),
    timer: { deadline: null, pausedRemainingMs: null },
    log: [],
    revision: 0,
  };
}

/**
 * Applies one admin command and returns the next state. The input state is never
 * modified. Throws DraftError when the command is not allowed in the current state.
 */
export function applyCommand(state: DraftState, command: DraftCommand, ctx: CommandContext): DraftState {
  const next = cloneState(state);
  const { now } = ctx;

  switch (command.type) {
    case 'configure': {
      // Rules and the hero pool shape the draft, so they are fixed once it starts.
      // Names, logos and match details are display-only and can change at any time
      // (the rotation map, for one, is only known after the draft begins).
      const changesRules = command.config !== undefined || command.heroPool !== undefined;
      if (changesRules) {
        requirePhase(next, ['setup'], 'Draft rules can only be changed before the draft starts.');
      }
      if (command.config) {
        next.config = resolveConfig(next.config, command.config);
        next.sequence = buildSequence(next.config.banFormat, next.config.pickOrder);
      }
      if (command.teams) {
        next.teams = resolveTeams(next.teams, command.teams);
      }
      if (command.match) {
        next.match = resolveMatch(next.match, command.match);
      }
      if (changesRules) {
        next.heroPool = normalizeHeroPool(command.heroPool ?? next.heroPool, next.sequence.length);
        Object.assign(next, emptySlots(next.sequence));
      }
      break;
    }

    case 'start': {
      requirePhase(next, ['setup'], 'The draft has already started.');
      next.phase = 'drafting';
      next.stepIndex = 0;
      next.timer = { deadline: now + seconds(next.config.turnSeconds), pausedRemainingMs: null };
      break;
    }

    case 'select': {
      requirePhase(next, ['drafting'], 'Heroes can only be selected while the draft is running.');
      if (!next.heroPool.includes(command.heroId)) {
        throw new DraftError('UNKNOWN_HERO', `"${command.heroId}" is not in this draft's hero pool.`);
      }
      if (usedHeroes(next).has(command.heroId)) {
        throw new DraftError('HERO_UNAVAILABLE', `"${command.heroId}" has already been banned or picked.`);
      }
      lockSelection(next, command.heroId, false, now);
      break;
    }

    case 'timeout': {
      requirePhase(next, ['drafting'], 'There is no turn to time out.');
      resolveTimeout(next, ctx);
      break;
    }

    case 'undo': {
      requirePhase(next, ['drafting', 'preparation', 'complete'], 'There is nothing to undo.');
      undoLastSelection(next, now);
      break;
    }

    case 'pause': {
      requirePhase(next, ['drafting', 'preparation'], 'The timer is not running.');
      if (isPaused(next)) {
        throw new DraftError('ALREADY_PAUSED', 'The timer is already paused.');
      }
      const remaining = Math.max(0, (next.timer.deadline ?? now) - now);
      next.timer = { deadline: null, pausedRemainingMs: remaining };
      break;
    }

    case 'resume': {
      requirePhase(next, ['drafting', 'preparation'], 'The timer is not running.');
      if (!isPaused(next)) {
        throw new DraftError('NOT_PAUSED', 'The timer is not paused.');
      }
      next.timer = { deadline: now + (next.timer.pausedRemainingMs ?? 0), pausedRemainingMs: null };
      break;
    }

    case 'swap': {
      requirePhase(next, ['preparation'], 'Heroes can only be traded during preparation.');
      const picks = next.picks[command.side];
      if (!isSlotIndex(command.from, picks.length) || !isSlotIndex(command.to, picks.length)) {
        throw new DraftError('INVALID_SLOT', 'Swap positions are out of range.');
      }
      const from = picks[command.from] ?? null;
      picks[command.from] = picks[command.to] ?? null;
      picks[command.to] = from;
      break;
    }

    case 'finish': {
      requirePhase(next, ['preparation'], 'The draft is not in preparation.');
      next.phase = 'complete';
      next.timer = { deadline: null, pausedRemainingMs: null };
      break;
    }

    case 'reset': {
      clearDraft(next);
      break;
    }

    case 'swapSides': {
      requirePhase(next, ['setup'], 'Sides can only be swapped before the draft starts.');
      next.teams = { blue: next.teams.red, red: next.teams.blue };
      break;
    }

    case 'nextGame': {
      requirePhase(next, ['preparation', 'complete'], 'Finish the draft before moving to the next game.');
      next.history.push({
        gameNumber: next.gameNumber,
        teams: {
          blue: { name: next.teams.blue.name, tag: next.teams.blue.tag },
          red: { name: next.teams.red.name, tag: next.teams.red.tag },
        },
        bans: next.bans,
        picks: next.picks,
        winner: command.winner,
      });
      next.gameNumber += 1;
      // Each game gets a new rotation map, so the old one should not linger on stream.
      next.match = { ...next.match, mapName: '' };
      clearDraft(next);
      break;
    }

    case 'newSeries': {
      requirePhase(next, ['setup'], 'Start a new series from match setup.');
      next.history = [];
      next.gameNumber = 1;
      break;
    }

    default: {
      const unknown: never = command;
      throw new DraftError('INVALID_PHASE', `Unknown command ${JSON.stringify(unknown)}.`);
    }
  }

  next.revision = state.revision + 1;
  return next;
}

/**
 * Advances timers. Returns the same state object when nothing changed, so callers
 * can compare by reference before broadcasting.
 */
export function tick(state: DraftState, ctx: CommandContext): DraftState {
  if (state.phase !== 'drafting' && state.phase !== 'preparation') return state;
  const { deadline } = state.timer;
  if (deadline === null || ctx.now < deadline) return state;

  if (state.phase === 'preparation') {
    return applyCommand(state, { type: 'finish' }, ctx);
  }
  if (state.config.timeoutBehavior === 'wait') return state;
  return applyCommand(state, { type: 'timeout' }, ctx);
}

/** Empties every slot and returns to setup, keeping settings, teams and the series. */
function clearDraft(next: DraftState): void {
  next.phase = 'setup';
  next.stepIndex = 0;
  next.log = [];
  next.timer = { deadline: null, pausedRemainingMs: null };
  Object.assign(next, emptySlots(next.sequence));
}

function resolveTimeout(next: DraftState, ctx: CommandContext): void {
  const step = requireCurrentStep(next);
  if (step.kind === 'ban') {
    lockSelection(next, null, true, ctx.now);
    return;
  }
  const pool = availableHeroes(next);
  if (pool.length === 0) {
    lockSelection(next, null, true, ctx.now);
    return;
  }
  const random = ctx.random ?? Math.random;
  const index = Math.min(pool.length - 1, Math.max(0, Math.floor(random() * pool.length)));
  lockSelection(next, pool[index] ?? null, true, ctx.now);
}

function lockSelection(next: DraftState, heroId: HeroId | null, auto: boolean, now: number): void {
  const step = requireCurrentStep(next);
  const slots = step.kind === 'ban' ? next.bans : next.picks;
  slots[step.side][step.slot] = heroId;
  next.log.push({
    stepIndex: step.index,
    side: step.side,
    kind: step.kind,
    slot: step.slot,
    heroId,
    auto,
    at: now,
  });
  next.stepIndex = step.index + 1;

  const reveal = seconds(next.config.revealSeconds);
  if (next.stepIndex >= next.sequence.length) {
    next.phase = 'preparation';
    scheduleTimer(next, now, reveal + seconds(next.config.preparationSeconds));
  } else {
    scheduleTimer(next, now, reveal + seconds(next.config.turnSeconds));
  }
}

function undoLastSelection(next: DraftState, now: number): void {
  const record = next.log.pop();
  if (!record) {
    throw new DraftError('NOTHING_TO_UNDO', 'There is nothing to undo.');
  }

  if (record.kind === 'ban') {
    next.bans[record.side][record.slot] = null;
  } else {
    // A trade during preparation may have moved the hero; put whatever now sits in
    // the step's own slot where the hero ended up, then free the step's slot.
    const picks = next.picks[record.side];
    const found = record.heroId === null ? -1 : picks.indexOf(record.heroId);
    if (found !== -1 && found !== record.slot) {
      picks[found] = picks[record.slot] ?? null;
    }
    picks[record.slot] = null;
  }

  next.stepIndex = record.stepIndex;
  next.phase = 'drafting';
  scheduleTimer(next, now, seconds(next.config.turnSeconds));
}

/** Starts a countdown, or loads it into the paused timer if the admin has paused. */
function scheduleTimer(next: DraftState, now: number, durationMs: number): void {
  if (isPaused(next)) {
    next.timer = { deadline: null, pausedRemainingMs: durationMs };
  } else {
    next.timer = { deadline: now + durationMs, pausedRemainingMs: null };
  }
}

function requirePhase(state: DraftState, phases: readonly DraftPhase[], message: string): void {
  if (!phases.includes(state.phase)) {
    throw new DraftError('INVALID_PHASE', message);
  }
}

function requireCurrentStep(state: DraftState): DraftStep {
  const step = currentStep(state);
  if (!step) {
    throw new DraftError('INVALID_PHASE', 'There is no turn in progress.');
  }
  return step;
}

function emptySlots(sequence: readonly DraftStep[]): { bans: SideSlots; picks: SideSlots } {
  const fill = (count: number) => Array.from({ length: count }, () => null as HeroId | null);
  return {
    bans: {
      blue: fill(countSlots(sequence, 'blue', 'ban')),
      red: fill(countSlots(sequence, 'red', 'ban')),
    },
    picks: {
      blue: fill(countSlots(sequence, 'blue', 'pick')),
      red: fill(countSlots(sequence, 'red', 'pick')),
    },
  };
}

function isSlotIndex(value: number, length: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < length;
}

function seconds(value: number): number {
  return value * 1000;
}

/** Draft state is plain JSON, so a JSON round trip is a complete deep copy. */
function cloneState(state: DraftState): DraftState {
  return JSON.parse(JSON.stringify(state)) as DraftState;
}
