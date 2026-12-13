import { DraftError } from './errors';
import type { DraftConfig, HeroId, MatchInfo, Side, TeamInfo, TeamsPatch } from './types';
import { PLAYERS_PER_TEAM, SIDES } from './types';

export const DEFAULT_CONFIG: DraftConfig = {
  banFormat: 10,
  pickOrder: 'alternating',
  turnSeconds: 50,
  revealSeconds: 2,
  preparationSeconds: 30,
  timeoutBehavior: 'auto',
};

const emptyPlayers = (): string[] => Array.from({ length: PLAYERS_PER_TEAM }, () => '');

export const DEFAULT_TEAMS: Record<Side, TeamInfo> = {
  blue: { name: 'Blue Team', tag: '', coach: '', logoUrl: '', players: emptyPlayers() },
  red: { name: 'Red Team', tag: '', coach: '', logoUrl: '', players: emptyPlayers() },
};

export const DEFAULT_MATCH: MatchInfo = { title: '', stage: '', matchLabel: '', mapName: '' };

export const LIMITS = {
  turnSeconds: { min: 10, max: 120 },
  revealSeconds: { min: 0, max: 10 },
  preparationSeconds: { min: 0, max: 120 },
  teamNameLength: 40,
  teamTagLength: 6,
  coachLength: 32,
  playerNameLength: 24,
  logoUrlLength: 500,
  matchFieldLength: 48,
  heroIdLength: 64,
} as const;

/** Accepts http(s) URLs and files the streamer put under /assets/. */
const LOGO_URL = /^(?!.*\.\.)(https?:\/\/[^\s"'<>]+|\/assets\/[\w\-./]+)$/i;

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

/** Merges team details into the current teams and validates them. */
export function resolveTeams(base: Record<Side, TeamInfo>, patch: TeamsPatch = {}): Record<Side, TeamInfo> {
  const teams: Record<Side, TeamInfo> = {
    blue: { ...base.blue, players: [...base.blue.players] },
    red: { ...base.red, players: [...base.red.players] },
  };
  for (const side of SIDES) {
    const change = patch[side];
    if (!change) continue;
    const team = teams[side];

    if (change.name !== undefined) {
      const name = cleanText('Team name', change.name, LIMITS.teamNameLength);
      if (name.length === 0) {
        throw new DraftError('INVALID_CONFIG', 'Team name cannot be empty.');
      }
      team.name = name;
    }
    if (change.tag !== undefined) {
      team.tag = cleanText('Team tag', change.tag, LIMITS.teamTagLength).toUpperCase();
    }
    if (change.coach !== undefined) {
      team.coach = cleanText('Coach name', change.coach, LIMITS.coachLength);
    }
    if (change.logoUrl !== undefined) {
      const logoUrl = cleanText('Logo URL', change.logoUrl, LIMITS.logoUrlLength);
      if (logoUrl !== '' && !LOGO_URL.test(logoUrl)) {
        throw new DraftError('INVALID_CONFIG', 'Logo URL must start with http://, https:// or /assets/.');
      }
      team.logoUrl = logoUrl;
    }
    if (change.players !== undefined) {
      if (!Array.isArray(change.players) || change.players.length !== PLAYERS_PER_TEAM) {
        throw new DraftError('INVALID_CONFIG', `A team needs exactly ${PLAYERS_PER_TEAM} player names.`);
      }
      team.players = change.players.map((player) => cleanText('Player name', player, LIMITS.playerNameLength));
    }
  }
  return teams;
}

/** Merges broadcast match details; every field is optional text. */
export function resolveMatch(base: MatchInfo, patch: Partial<MatchInfo> = {}): MatchInfo {
  const match: MatchInfo = { ...base };
  const labels: Record<keyof MatchInfo, string> = {
    title: 'Event name',
    stage: 'Stage',
    matchLabel: 'Match label',
    mapName: 'Map name',
  };
  for (const key of Object.keys(labels) as Array<keyof MatchInfo>) {
    const value = patch[key];
    if (value !== undefined) match[key] = cleanText(labels[key], value, LIMITS.matchFieldLength);
  }
  return match;
}

/** Short team name for the overlay: the tag if set, otherwise the first letters of the name. */
export function teamTag(team: Pick<TeamInfo, 'name' | 'tag'>): string {
  if (team.tag) return team.tag;
  const words = team.name.split(/\s+/).filter(Boolean);
  const initials = words.length > 1 ? words.map((word) => word[0]).join('') : team.name;
  return initials.slice(0, 4).toUpperCase();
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

function cleanText(label: string, value: unknown, maxLength: number): string {
  if (typeof value !== 'string') {
    throw new DraftError('INVALID_CONFIG', `${label} must be text.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new DraftError('INVALID_CONFIG', `${label} must be at most ${maxLength} characters.`);
  }
  return trimmed;
}
