import { currentStep, type DraftState, type DraftStep, type Side } from '@mlbb/engine';
import { heroName } from '@mlbb/heroes';
import { Countdown } from './Countdown';

export interface PickSlotRef {
  side: Side;
  index: number;
}

interface DraftBoardProps {
  state: DraftState;
  clockOffset: number;
  /** Admin only: the pick slot chosen as the first half of a trade. */
  selectedPick?: PickSlotRef | null;
  onPickClick?: (slot: PickSlotRef) => void;
}

/** Compact board for the admin panel; the stream uses the broadcast bar instead. */
export function DraftBoard({ state, clockOffset, selectedPick, onPickClick }: DraftBoardProps) {
  const step = currentStep(state);
  return (
    <div className="board">
      <TeamColumn side="blue" state={state} step={step} selectedPick={selectedPick} onPickClick={onPickClick} />
      <div className="board__center">
        <p className="board__phase">{phaseTitle(state)}</p>
        <Countdown state={state} clockOffset={clockOffset} />
        <p className="board__turn">{turnText(state, step)}</p>
      </div>
      <TeamColumn side="red" state={state} step={step} selectedPick={selectedPick} onPickClick={onPickClick} />
    </div>
  );
}

interface TeamColumnProps {
  side: Side;
  state: DraftState;
  step: DraftStep | null;
  selectedPick?: PickSlotRef | null;
  onPickClick?: (slot: PickSlotRef) => void;
}

function TeamColumn({ side, state, step, selectedPick, onPickClick }: TeamColumnProps) {
  const isActive = (kind: 'ban' | 'pick', slot: number) =>
    step !== null && step.side === side && step.kind === kind && step.slot === slot;
  const canTrade = state.phase === 'preparation' && onPickClick !== undefined;

  return (
    <section className={`team team--${side}`} aria-label={`${state.teams[side].name}, ${side} side`}>
      <h2 className="team__name">{state.teams[side].name}</h2>

      <ol className="team__bans" aria-label="Bans">
        {state.bans[side].map((hero, slot) => {
          const filled = isFilled(state, side, 'ban', slot);
          return (
            <li
              key={`${slot}-${hero ?? 'empty'}`}
              className={[
                'ban',
                isActive('ban', slot) && 'ban--active',
                hero && 'ban--locked',
                filled && !hero && 'ban--skipped',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {hero ? heroName(hero) : filled ? 'No ban' : `Ban ${slot + 1}`}
            </li>
          );
        })}
      </ol>

      <ol className="team__picks" aria-label="Picks">
        {state.picks[side].map((hero, slot) => {
          const selected = selectedPick?.side === side && selectedPick.index === slot;
          const className = [
            'pick',
            isActive('pick', slot) && 'pick--active',
            hero && 'pick--locked',
            selected && 'pick--selected',
          ]
            .filter(Boolean)
            .join(' ');
          const label = hero ? heroName(hero) : `Pick ${slot + 1}`;
          return (
            <li key={`${slot}-${hero ?? 'empty'}`} className={className}>
              {canTrade && hero ? (
                <button type="button" className="pick__trade" onClick={() => onPickClick?.({ side, index: slot })}>
                  {label}
                </button>
              ) : (
                <span>{label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** True when the step for this slot has been played, even if it was left empty. */
function isFilled(state: DraftState, side: Side, kind: 'ban' | 'pick', slot: number): boolean {
  return state.log.some((entry) => entry.side === side && entry.kind === kind && entry.slot === slot);
}

function phaseTitle(state: DraftState): string {
  switch (state.phase) {
    case 'setup':
      return 'Waiting to start';
    case 'drafting': {
      const step = currentStep(state);
      if (!step) return 'Draft';
      // Count how many runs of bans (or picks) have started, so the second ban run reads "Ban phase 2".
      const runStarts = state.sequence
        .slice(0, step.index + 1)
        .filter((s, i, all) => s.kind !== all[i - 1]?.kind);
      const round = runStarts.filter((s) => s.kind === step.kind).length;
      return `${step.kind === 'ban' ? 'Ban' : 'Pick'} phase ${round}`;
    }
    case 'preparation':
      return 'Preparation';
    case 'complete':
      return 'Draft complete';
  }
}

function turnText(state: DraftState, step: DraftStep | null): string {
  if (state.phase === 'setup') return `${state.teams.blue.name} vs ${state.teams.red.name}`;
  if (state.phase === 'preparation') return 'Teams can trade heroes';
  if (state.phase === 'complete') return 'Good luck, have fun';
  if (!step) return '';
  return `${state.teams[step.side].name} ${step.kind === 'ban' ? 'bans' : 'picks'}`;
}
