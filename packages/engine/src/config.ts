import { DraftError } from './errors';
import type { DraftConfig, HeroId, Side, TeamInfo, TeamsPatch } from './types';
import { SIDES } from './types';

export const DEFAULT_CONFIG: DraftConfig = {
  banFormat: 10,
  pickOrder: 'alternating',
  turnSeconds: 50,
  revealSeconds: 2,
  preparationSeconds: 30,
  timeoutBehavior: 'auto',
};

export const DEFAULT_TEAMS: Record<Side, TeamInfo> = {
  blue: { name: 'Blue Team' },
  red: { name: 'Red Team' },
};

export const LIMITS = {
  turnSeconds: { min: 10, max: 120 },
  revealSeconds: { min: 0, max: 10 },
  preparationSeconds: { min: 0, max: 120 },
  teamNameLength: 40,
  heroIdLength: 64,
} as const;

/** Merges a partial config into a base config and validates the result. */
export function resolveConfig(base: DraftConfig, patch: Partial<DraftConfig> = {}): DraftConfig {
  const config: DraftConfig = { ...base };
  for (const key of Object.keys(patch) as Array<keyof DraftConfig>) {
    const value = patch[key];
    if (value !== undefined) {
      (config as unknown as Record<string, unknown>)[key] = value;
    }
  }

  if (config.banFormat !== 6 && config.banFormat !== 10) {
    throw new DraftError('INVALID_CONFIG', 'Ban format must be 6 or 10.');
  }
  if (config.pickOrder !== 'alternating' && config.pickOrder !== 'snake') {
    throw new DraftError('INVALID_CONFIG', 'Pick order must be "alternating" or "snake".');
  }
  if (config.timeoutBehavior !== 'auto' && config.timeoutBehavior !== 'wait') {
    throw new DraftError('INVALID_CONFIG', 'Timeout behavior must be "auto" or "wait".');
  }
  assertWholeNumber('Turn time', config.turnSeconds, LIMITS.turnSeconds);
  assertWholeNumber('Reveal time', config.revealSeconds, LIMITS.revealSeconds);
  assertWholeNumber('Preparation time', config.preparationSeconds, LIMITS.preparationSeconds);

  return config;
}

/** Merges team names into the current teams; names are trimmed and must not be empty. */
export function resolveTeams(base: Record<Side, TeamInfo>, patch: TeamsPatch = {}): Record<Side, TeamInfo> {
  const teams: Record<Side, TeamInfo> = { blue: { ...base.blue }, red: { ...base.red } };
  for (const side of SIDES) {
    const name = patch[side]?.name;
    if (name === undefined) continue;
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      throw new DraftError('INVALID_CONFIG', 'Team name cannot be empty.');
    }
    if (trimmed.length > LIMITS.teamNameLength) {
      throw new DraftError(
        'INVALID_CONFIG',
        `Team name must be at most ${LIMITS.teamNameLength} characters.`,
      );
    }
    teams[side] = { ...teams[side], name: trimmed };
  }
  return teams;
}

/** Removes blanks and duplicates, and makes sure there are enough heroes to fill every step. */
export function normalizeHeroPool(pool: readonly HeroId[], minSize: number): HeroId[] {
  const unique: HeroId[] = [];
  const seen = new Set<HeroId>();
  for (const raw of pool) {
    if (typeof raw !== 'string') continue;
    const id = raw.trim();
    if (id.length === 0 || id.length > LIMITS.heroIdLength || seen.has(id)) continue;
    seen.add(id);
    unique.push(id);
  }
  if (unique.length < minSize) {
    throw new DraftError(
      'INVALID_CONFIG',
      `The hero pool needs at least ${minSize} heroes for this format; it has ${unique.length}.`,
    );
  }
  return unique;
}

function assertWholeNumber(label: string, value: number, range: { min: number; max: number }): void {
  if (!Number.isInteger(value) || value < range.min || value > range.max) {
    throw new DraftError(
      'INVALID_CONFIG',
      `${label} must be a whole number of seconds from ${range.min} to ${range.max}.`,
    );
  }
}
