import type { GameRecord, HeroId, HeroStats } from './types';
import { SIDES } from './types';

/** Pick, ban and win counts per hero across the recorded games of a series. */
export function heroStats(history: readonly GameRecord[]): Record<HeroId, HeroStats> {
  const stats: Record<HeroId, HeroStats> = {};
  const entry = (hero: HeroId): HeroStats => {
    let found = stats[hero];
    if (!found) {
      found = { picks: 0, bans: 0, wins: 0, decided: 0 };
      stats[hero] = found;
    }
    return found;
  };

  for (const game of history) {
    for (const side of SIDES) {
      for (const hero of game.bans[side]) {
        if (hero !== null) entry(hero).bans += 1;
      }
      for (const hero of game.picks[side]) {
        if (hero === null) continue;
        const record = entry(hero);
        record.picks += 1;
        if (game.winner !== null) {
          record.decided += 1;
          if (game.winner === side) record.wins += 1;
        }
      }
    }
  }
  return stats;
}

/** Win rate from 0 to 1, or null when the hero has no picks in decided games. */
export function winRate(stats: HeroStats | undefined): number | null {
  if (!stats || stats.decided === 0) return null;
  return stats.wins / stats.decided;
}
