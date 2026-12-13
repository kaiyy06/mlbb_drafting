import { describe, expect, it } from 'vitest';
import { buildSequence, countSlots } from '../src';

const compact = (banFormat: 6 | 10, pickOrder: 'alternating' | 'snake') =>
  buildSequence(banFormat, pickOrder).map((step) => `${step.side}:${step.kind}`);

describe('buildSequence', () => {
  it('matches the Organizer\'s Guideline table for 10Ban', () => {
    expect(compact(10, 'alternating')).toEqual([
      // Steps 1-6: bans
      'blue:ban', 'red:ban', 'blue:ban', 'red:ban', 'blue:ban', 'red:ban',
      // Steps 7-12: picks
      'blue:pick', 'red:pick', 'blue:pick', 'red:pick', 'blue:pick', 'red:pick',
      // Steps 13-16: bans, red first
      'red:ban', 'blue:ban', 'red:ban', 'blue:ban',
      // Steps 17-20: picks, red first
      'red:pick', 'blue:pick', 'red:pick', 'blue:pick',
    ]);
  });

  it('gives 6Ban three bans and five picks per side with no second ban phase', () => {
    const sequence = buildSequence(6, 'alternating');
    expect(sequence).toHaveLength(16);
    for (const side of ['blue', 'red'] as const) {
      expect(countSlots(sequence, side, 'ban')).toBe(3);
      expect(countSlots(sequence, side, 'pick')).toBe(5);
    }
    expect(sequence.slice(6).every((step) => step.kind === 'pick')).toBe(true);
  });

  it('supports the snake pick order as an option', () => {
    const picks = compact(10, 'snake').filter((entry) => entry.endsWith('pick'));
    expect(picks).toEqual([
      'blue:pick', 'red:pick', 'red:pick', 'blue:pick', 'blue:pick', 'red:pick',
      'red:pick', 'blue:pick', 'blue:pick', 'red:pick',
    ]);
  });

  it('numbers steps and per-side slots from zero without gaps', () => {
    for (const banFormat of [6, 10] as const) {
      for (const pickOrder of ['alternating', 'snake'] as const) {
        const sequence = buildSequence(banFormat, pickOrder);
        sequence.forEach((step, index) => expect(step.index).toBe(index));
        for (const side of ['blue', 'red'] as const) {
          for (const kind of ['ban', 'pick'] as const) {
            const slots = sequence
              .filter((step) => step.side === side && step.kind === kind)
              .map((step) => step.slot);
            expect(slots).toEqual(slots.map((_, i) => i));
          }
        }
      }
    }
  });
});
