import { displaySeconds, isPaused, type DraftState } from '@mlbb/engine';
import { useNow } from '../lib/useNow';

interface CountdownProps {
  state: DraftState;
  clockOffset: number;
}

/** The only part of the board that re-renders on a timer. */
export function Countdown({ state, clockOffset }: CountdownProps) {
  const now = useNow(clockOffset);
  const seconds = displaySeconds(state, now);
  if (seconds === null) return null;

  const limit = state.phase === 'preparation' ? state.config.preparationSeconds : state.config.turnSeconds;
  const progress = limit > 0 ? Math.min(1, seconds / limit) : 0;
  const paused = isPaused(state);
  const low = !paused && seconds <= 10;

  return (
    <div className={`countdown${low ? ' countdown--low' : ''}${paused ? ' countdown--paused' : ''}`}>
      <span className="countdown__value" aria-live="off">
        {seconds}
      </span>
      {paused && <span className="countdown__status">Paused</span>}
      <div className="countdown__bar" aria-hidden="true">
        <div className="countdown__fill" style={{ transform: `scaleX(${progress})` }} />
      </div>
    </div>
  );
}
