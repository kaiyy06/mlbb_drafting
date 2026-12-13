import { isPaused, type DraftCommand, type DraftState } from '@mlbb/engine';
import { useEffect, useState } from 'react';

interface AdminControlsProps {
  state: DraftState;
  busy: boolean;
  run: (command: DraftCommand) => void;
}

export function AdminControls({ state, busy, run }: AdminControlsProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  // Ask for a second click within a few seconds before wiping the draft.
  useEffect(() => {
    if (!confirmReset) return;
    const id = window.setTimeout(() => setConfirmReset(false), 4_000);
    return () => window.clearTimeout(id);
  }, [confirmReset]);

  if (state.phase === 'setup') return null;

  const running = state.phase === 'drafting' || state.phase === 'preparation';
  const paused = isPaused(state);

  return (
    <div className="actions actions--controls" role="toolbar" aria-label="Draft controls">
      {running && (
        <button type="button" className="button" disabled={busy} onClick={() => run(paused ? { type: 'resume' } : { type: 'pause' })}>
          {paused ? 'Resume timer' : 'Pause timer'}
        </button>
      )}
      {state.phase === 'drafting' && (
        <button type="button" className="button" disabled={busy} onClick={() => run({ type: 'timeout' })}>
          End turn now
        </button>
      )}
      {state.phase === 'preparation' && (
        <button type="button" className="button" disabled={busy} onClick={() => run({ type: 'finish' })}>
          End preparation
        </button>
      )}
      <button type="button" className="button" disabled={busy || state.log.length === 0} onClick={() => run({ type: 'undo' })}>
        Undo
      </button>
      <button
        type="button"
        className={`button${confirmReset ? ' button--danger' : ''}`}
        disabled={busy}
        onClick={() => {
          if (confirmReset) {
            setConfirmReset(false);
            run({ type: 'reset' });
          } else {
            setConfirmReset(true);
          }
        }}
      >
        {confirmReset ? 'Click again to reset' : 'Reset draft'}
      </button>
    </div>
  );
}
