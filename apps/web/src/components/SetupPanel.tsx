import { LIMITS, type DraftCommand, type DraftConfig, type DraftState, type Side } from '@mlbb/engine';
import { useEffect, useState } from 'react';

interface SetupPanelProps {
  state: DraftState;
  busy: boolean;
  run: (command: DraftCommand) => void;
}

export function SetupPanel({ state, busy, run }: SetupPanelProps) {
  const configure = (config: Partial<DraftConfig>) => run({ type: 'configure', config });

  return (
    <section className="panel" aria-labelledby="setup-title">
      <h2 id="setup-title" className="panel__title">
        Match setup
      </h2>

      <div className="form-grid">
        <TeamNameField side="blue" state={state} run={run} />
        <TeamNameField side="red" state={state} run={run} />

        <label className="field">
          <span className="field__label">Bans</span>
          <select
            className="input"
            value={state.config.banFormat}
            onChange={(event) => configure({ banFormat: Number(event.target.value) as 6 | 10 })}
          >
            <option value={10}>10 bans (5 per team)</option>
            <option value={6}>6 bans (3 per team)</option>
          </select>
        </label>

        <label className="field">
          <span className="field__label">Time per ban or pick</span>
          <select
            className="input"
            value={state.config.turnSeconds}
            onChange={(event) => configure({ turnSeconds: Number(event.target.value) })}
          >
            {[50, 30].includes(state.config.turnSeconds) ? null : (
              <option value={state.config.turnSeconds}>{state.config.turnSeconds} seconds</option>
            )}
            <option value={50}>50 seconds (lobby default)</option>
            <option value={30}>30 seconds</option>
          </select>
        </label>

        <label className="field">
          <span className="field__label">Pick order</span>
          <select
            className="input"
            value={state.config.pickOrder}
            onChange={(event) => configure({ pickOrder: event.target.value as DraftConfig['pickOrder'] })}
          >
            <option value="alternating">Alternating (official table)</option>
            <option value="snake">Snake (1-2-2-1)</option>
          </select>
        </label>

        <label className="field">
          <span className="field__label">When time runs out</span>
          <select
            className="input"
            value={state.config.timeoutBehavior}
            onChange={(event) =>
              configure({ timeoutBehavior: event.target.value as DraftConfig['timeoutBehavior'] })
            }
          >
            <option value="auto">Skip the ban, random pick</option>
            <option value="wait">Wait for me</option>
          </select>
        </label>
      </div>

      <div className="actions">
        <button type="button" className="button" disabled={busy} onClick={() => run({ type: 'swapSides' })}>
          Swap sides
        </button>
        <button type="button" className="button button--primary" disabled={busy} onClick={() => run({ type: 'start' })}>
          Start draft
        </button>
      </div>
    </section>
  );
}

interface TeamNameFieldProps {
  side: Side;
  state: DraftState;
  run: (command: DraftCommand) => void;
}

function TeamNameField({ side, state, run }: TeamNameFieldProps) {
  const saved = state.teams[side].name;
  const [value, setValue] = useState(saved);
  useEffect(() => setValue(saved), [saved]);

  const commit = () => {
    const trimmed = value.trim();
    if (trimmed === '') {
      setValue(saved);
      return;
    }
    if (trimmed === saved) return;
    const teams = side === 'blue' ? { blue: { name: trimmed } } : { red: { name: trimmed } };
    run({ type: 'configure', teams });
  };

  return (
    <label className="field">
      <span className="field__label">{side === 'blue' ? 'Blue side team' : 'Red side team'}</span>
      <input
        className={`input input--${side}`}
        value={value}
        maxLength={LIMITS.teamNameLength}
        onChange={(event) => setValue(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
      />
    </label>
  );
}
