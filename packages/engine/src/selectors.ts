import type { DraftState, DraftStep, HeroId, SelectionRecord } from './types';

/** The step waiting for a selection, or null outside the drafting phase. */
export function currentStep(state: DraftState): DraftStep | null {
  if (state.phase !== 'drafting') return null;
  return state.sequence[state.stepIndex] ?? null;
}

/** Every hero already banned or picked by either side. */
export function usedHeroes(state: DraftState): Set<HeroId> {
  const used = new Set<HeroId>();
  for (const group of [state.bans, state.picks]) {
    for (const hero of [...group.blue, ...group.red]) {
      if (hero !== null) used.add(hero);
    }
  }
  return used;
}

export function isHeroAvailable(state: DraftState, heroId: HeroId): boolean {
  return state.heroPool.includes(heroId) && !usedHeroes(state).has(heroId);
}

export function availableHeroes(state: DraftState): HeroId[] {
  const used = usedHeroes(state);
  return state.heroPool.filter((hero) => !used.has(hero));
}

export function isPaused(state: DraftState): boolean {
  return state.timer.pausedRemainingMs !== null;
}

/** Milliseconds until the running phase ends, including any reveal time; null when idle. */
export function remainingMs(state: DraftState, now: number): number | null {
  if (state.timer.pausedRemainingMs !== null) return state.timer.pausedRemainingMs;
  if (state.timer.deadline === null) return null;
  return Math.max(0, state.timer.deadline - now);
}

/**
 * Whole seconds to show on the countdown. The reveal time that precedes each turn
 * is hidden, so a 50-second turn shows 50 while the previous hero is on screen.
 */
export function displaySeconds(state: DraftState, now: number): number | null {
  const remaining = remainingMs(state, now);
  if (remaining === null) return null;
  const limitSeconds =
    state.phase === 'preparation' ? state.config.preparationSeconds : state.config.turnSeconds;
  return Math.min(limitSeconds, Math.ceil(remaining / 1000));
}

export function lastSelection(state: DraftState): SelectionRecord | null {
  return state.log[state.log.length - 1] ?? null;
}

/** True while the most recent selection is inside its reveal window. */
export function isRevealing(state: DraftState, now: number): boolean {
  const last = lastSelection(state);
  if (!last) return false;
  return now < last.at + state.config.revealSeconds * 1000;
}
