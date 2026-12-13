import type { BanFormat, DraftActionKind, DraftStep, PickOrder, Side } from './types';

type Entry = readonly [Side, DraftActionKind];

const ban = (side: Side): Entry => [side, 'ban'];
const pick = (side: Side): Entry => [side, 'pick'];

/** Steps 1-6: both 6Ban and 10Ban open with three alternating bans per side. */
const FIRST_BANS: readonly Entry[] = [
  ban('blue'),
  ban('red'),
  ban('blue'),
  ban('red'),
  ban('blue'),
  ban('red'),
];

/** Steps 13-16 of 10Ban: red bans first in the second ban phase. */
const SECOND_BANS: readonly Entry[] = [ban('red'), ban('blue'), ban('red'), ban('blue')];

const PICK_ORDERS: Record<PickOrder, { first: readonly Entry[]; second: readonly Entry[] }> = {
  // Organizer's Guideline table: steps 7-12 and 17-20.
  alternating: {
    first: [pick('blue'), pick('red'), pick('blue'), pick('red'), pick('blue'), pick('red')],
    second: [pick('red'), pick('blue'), pick('red'), pick('blue')],
  },
  snake: {
    first: [pick('blue'), pick('red'), pick('red'), pick('blue'), pick('blue'), pick('red')],
    second: [pick('red'), pick('blue'), pick('blue'), pick('red')],
  },
};

/**
 * Builds the ordered list of turns for a tournament draft.
 *
 * 10Ban follows the published table exactly. The guideline gives no table for
 * 6Ban, so it is modelled as the same order without the second ban phase.
 */
export function buildSequence(banFormat: BanFormat, pickOrder: PickOrder): DraftStep[] {
  const picks = PICK_ORDERS[pickOrder];
  const entries: Entry[] = [
    ...FIRST_BANS,
    ...picks.first,
    ...(banFormat === 10 ? SECOND_BANS : []),
    ...picks.second,
  ];
  return toSteps(entries);
}

function toSteps(entries: readonly Entry[]): DraftStep[] {
  const counters: Record<Side, Record<DraftActionKind, number>> = {
    blue: { ban: 0, pick: 0 },
    red: { ban: 0, pick: 0 },
  };
  return entries.map(([side, kind], index) => {
    const slot = counters[side][kind];
    counters[side][kind] = slot + 1;
    return { index, side, kind, slot };
  });
}

export function countSlots(sequence: readonly DraftStep[], side: Side, kind: DraftActionKind): number {
  return sequence.filter((step) => step.side === side && step.kind === kind).length;
}
