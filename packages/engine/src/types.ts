export type Side = 'blue' | 'red';

export const SIDES: readonly Side[] = ['blue', 'red'];

export type DraftActionKind = 'ban' | 'pick';

export type HeroId = string;

/** Matches the "BP Type" option of the in-game tournament lobby. */
export type BanFormat = 6 | 10;

/**
 * `alternating` follows the order table in Moonton's MLBB Organizer's Guideline.
 * `snake` is the 1-2-2-1 order some community tools use; kept as an option in
 * case the live lobby differs from the published table.
 */
export type PickOrder = 'alternating' | 'snake';

/**
 * What happens when a turn's timer runs out.
 * `auto`: a ban is left empty and a pick gets a random available hero.
 * `wait`: the timer stays at zero until the admin acts.
 */
export type TimeoutBehavior = 'auto' | 'wait';

export interface DraftConfig {
  banFormat: BanFormat;
  pickOrder: PickOrder;
  /** Seconds per ban or pick. The lobby default is 50, with 30 as an option. */
  turnSeconds: number;
  /** Seconds a locked hero is shown before the next turn starts. */
  revealSeconds: number;
  /** Seconds of preparation (hero trading) after the last pick. */
  preparationSeconds: number;
  timeoutBehavior: TimeoutBehavior;
}

/** Every team fields five players; player i plays the hero in pick slot i. */
export const PLAYERS_PER_TEAM = 5;

export interface TeamInfo {
  name: string;
  /** Short name for tight spaces on the overlay, e.g. "FCON". Empty to derive one from the name. */
  tag: string;
  coach: string;
  /** http(s) URL or a path under /assets/; empty for no logo. */
  logoUrl: string;
  /** Exactly PLAYERS_PER_TEAM names, in pick-slot order. Empty strings are allowed. */
  players: string[];
}

/** Broadcast details shown in the middle of the overlay. All fields may be empty. */
export interface MatchInfo {
  /** Event or league name, e.g. "MPL ID Season 18". */
  title: string;
  /** e.g. "Grand Finals". */
  stage: string;
  /** e.g. "Match 10". */
  matchLabel: string;
  /** The rotation map for this game, e.g. "Golden Turret". */
  mapName: string;
}

/** A finished game kept for the series, used for hero pick/ban/win stats. */
export interface GameRecord {
  gameNumber: number;
  teams: Record<Side, { name: string; tag: string }>;
  bans: SideSlots;
  picks: SideSlots;
  /** null when the admin skipped recording a winner. */
  winner: Side | null;
}

export interface HeroStats {
  picks: number;
  bans: number;
  wins: number;
  /** Picks in games that have a recorded winner; the win rate is wins / decided. */
  decided: number;
}

export interface DraftStep {
  /** Position in the sequence, starting at 0. */
  index: number;
  side: Side;
  kind: DraftActionKind;
  /** Which of this side's bans or picks the step fills, starting at 0. */
  slot: number;
}

export type DraftPhase = 'setup' | 'drafting' | 'preparation' | 'complete';

export interface DraftTimer {
  /** Epoch milliseconds when the running phase ends; null while paused or idle. */
  deadline: number | null;
  /** Milliseconds left when the timer was paused; null while running or idle. */
  pausedRemainingMs: number | null;
}

export interface SelectionRecord {
  stepIndex: number;
  side: Side;
  kind: DraftActionKind;
  slot: number;
  /** null for a ban that was left empty. */
  heroId: HeroId | null;
  /** true when the timer made the selection instead of the admin. */
  auto: boolean;
  /** Epoch milliseconds when the selection was locked. */
  at: number;
}

export type SideSlots = Record<Side, Array<HeroId | null>>;

export interface DraftState {
  config: DraftConfig;
  teams: Record<Side, TeamInfo>;
  match: MatchInfo;
  /** Game number within the series, starting at 1. */
  gameNumber: number;
  /** Earlier games of the series, oldest first. */
  history: GameRecord[];
  /** Heroes that may be banned or picked in this draft. */
  heroPool: HeroId[];
  sequence: DraftStep[];
  phase: DraftPhase;
  /** Index of the step waiting for a selection; equals sequence.length once all steps are done. */
  stepIndex: number;
  bans: SideSlots;
  picks: SideSlots;
  timer: DraftTimer;
  log: SelectionRecord[];
  /** Increases by one with every accepted command or timer event. */
  revision: number;
}

export type TeamsPatch = Partial<Record<Side, Partial<TeamInfo>>>;

export type DraftCommand =
  | {
      type: 'configure';
      config?: Partial<DraftConfig>;
      teams?: TeamsPatch;
      match?: Partial<MatchInfo>;
      heroPool?: readonly HeroId[];
    }
  | { type: 'start' }
  | { type: 'select'; heroId: HeroId }
  | { type: 'timeout' }
  | { type: 'undo' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'swap'; side: Side; from: number; to: number }
  | { type: 'finish' }
  | { type: 'reset' }
  | { type: 'swapSides' }
  /** Saves the finished game to the series and opens setup for the next game. */
  | { type: 'nextGame'; winner: Side | null }
  /** Clears the series history and starts again from game 1. */
  | { type: 'newSeries' };

export interface CommandContext {
  /** Current time in epoch milliseconds. */
  now: number;
  /** Returns a number in [0, 1). Defaults to Math.random. */
  random?: () => number;
}
