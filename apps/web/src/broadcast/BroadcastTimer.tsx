import { currentStep, displaySeconds, isPaused, teamTag, type DraftState } from '@mlbb/engine';
import { useNow } from '../lib/useNow';

interface BroadcastTimerProps {
  state: DraftState;
  clockOffset: number;
}

/** Countdown with an arrow pointing at the team on the clock. Re-renders on its own timer. */
export function BroadcastTimer({ state, clockOffset }: BroadcastTimerProps) {
  const now = useNow(clockOffset);
  const step = currentStep(state);
  const seconds = displaySeconds(state, now);
  const paused = isPaused(state);
  const low = seconds !== null && seconds <= 10 && !paused;

  let label = '';
  switch (state.phase) {
    case 'setup':
      label = 'Draft starting soon';
      break;
    case 'drafting':
      label = step ? `${teamTag(state.teams[step.side])} ${step.kind === 'ban' ? 'ban' : 'pick'}` : '';
      break;
    case 'preparation':
      label = 'Preparation';
      break;
    case 'complete':
      label = 'Draft complete';
      break;
  }
  if (paused) label = 'Paused';

  return (
    <div className={`bc-timer${low ? ' is-low' : ''}${step ? ` is-${step.side}` : ''}`}>
      <div className="bc-timer__row">
        <span className="bc-timer__arrow bc-timer__arrow--blue" aria-hidden="true">
          {step?.side === 'blue' ? '◀' : ''}
        </span>
        <span className="bc-timer__value">{seconds ?? ''}</span>
        <span className="bc-timer__arrow bc-timer__arrow--red" aria-hidden="true">
          {step?.side === 'red' ? '▶' : ''}
        </span>
      </div>
      <p className="bc-timer__label">{label}</p>
    </div>
  );
}
