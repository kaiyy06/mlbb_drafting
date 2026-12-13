import {
  LIMITS,
  type DraftCommand,
  type DraftConfig,
  type DraftState,
  type MatchInfo,
  type Side,
  type TeamInfo,
} from '@mlbb/engine';
import { useEffect, useState } from 'react';
import { TextField } from './TextField';

interface PanelProps {
  state: DraftState;
  busy: boolean;
  run: (command: DraftCommand) => void;
}

/** Everything the admin sets before a game: match details, both teams and the draft rules. */
export function SetupPanel({ state, busy, run }: PanelProps) {
  const [confirmNewSeries, setConfirmNewSeries] = useState(false);
  useEffect(() => {
    if (!confirmNewSeries) return;
    const id = window.setTimeout(() => setConfirmNewSeries(false), 4_000);
    return () => window.clearTimeout(id);
  }, [confirmNewSeries]);

  return (
    <section className="panel" aria-labelledby="setup-title">
      <div className="panel__head">
        <h2 id="setup-title" className="panel__title">
          Game {state.gameNumber} setup
        </h2>
        {state.history.length > 0 && (
          <p className="muted">
            {state.history.length} earlier {state.history.length === 1 ? 'game' : 'games'} in this series
          </p>
        )}
      </div>

      <MatchFields state={state} run={run} />

      <div className="team-forms">
        <TeamFields side="blue" team={state.teams.blue} run={run} />
        <TeamFields side="red" team={state.teams.red} run={run} />
      </div>

      <RulesFields state={state} run={run} />

      <div className="actions">
        <button type="button" className="button" disabled={busy} onClick={() => run({ type: 'swapSides' })}>
          Swap sides
        </button>
        {state.history.length > 0 && (
          <button
            type="button"
            className={`button${confirmNewSeries ? ' button--danger' : ''}`}
            disabled={busy}
            onClick={() => {
              if (confirmNewSeries) {
                setConfirmNewSeries(false);
                run({ type: 'newSeries' });
              } else {
                setConfirmNewSeries(true);
              }
            }}
          >
            {confirmNewSeries ? 'Click again to clear the series' : 'Start a new series'}
          </button>
        )}
        <button type="button" className="button button--primary" disabled={busy} onClick={() => run({ type: 'start' })}>
          Start draft
        </button>
      </div>
    </section>
  );
}

/** Event, stage, match label and map. Also shown during the draft so the map can be filled in. */
export function MatchFields({ state, run }: Omit<PanelProps, 'busy'>) {
  const set = (match: Partial<MatchInfo>) => run({ type: 'configure', match });
  const max = LIMITS.matchFieldLength;
  return (
    <fieldset className="fieldset">
      <legend className="fieldset__legend">Match</legend>
      <div className="form-grid">
        <TextField label="Event" value={state.match.title} maxLength={max} placeholder="MPL ID Season 18" onCommit={(title) => set({ title })} />
        <TextField label="Stage" value={state.match.stage} maxLength={max} placeholder="Grand Finals" onCommit={(stage) => set({ stage })} />
        <TextField label="Match" value={state.match.matchLabel} maxLength={max} placeholder="Match 10" onCommit={(matchLabel) => set({ matchLabel })} />
        <TextField label="Map" value={state.match.mapName} maxLength={max} placeholder="Golden Turret" onCommit={(mapName) => set({ mapName })} />
      </div>
    </fieldset>
  );
}

interface TeamFieldsProps {
  side: Side;
  team: TeamInfo;
  run: (command: DraftCommand) => void;
}

function TeamFields({ side, team, run }: TeamFieldsProps) {
  const set = (patch: Partial<TeamInfo>) =>
    run({ type: 'configure', teams: side === 'blue' ? { blue: patch } : { red: patch } });
  const setPlayer = (index: number, name: string) =>
    set({ players: team.players.map((player, i) => (i === index ? name : player)) });

  return (
    <fieldset className={`fieldset fieldset--${side}`}>
      <legend className="fieldset__legend">{side === 'blue' ? 'Blue side' : 'Red side'}</legend>
      <div className="form-grid form-grid--team">
        <TextField
          label="Team name"
          value={team.name}
          maxLength={LIMITS.teamNameLength}
          required
          className={`input--${side}`}
          onCommit={(name) => set({ name })}
        />
        <TextField label="Tag" value={team.tag} maxLength={LIMITS.teamTagLength} placeholder="FCON" onCommit={(tag) => set({ tag })} />
        <TextField label="Coach" value={team.coach} maxLength={LIMITS.coachLength} onCommit={(coach) => set({ coach })} />
        <TextField
          label="Logo URL"
          value={team.logoUrl}
          maxLength={LIMITS.logoUrlLength}
          placeholder="https://… or /assets/logos/team.png"
          onCommit={(logoUrl) => set({ logoUrl })}
        />
      </div>
      <div className="form-grid form-grid--players">
        {team.players.map((player, index) => (
          <TextField
            key={index}
            label={`Player ${index + 1}`}
            value={player}
            maxLength={LIMITS.playerNameLength}
            onCommit={(name) => setPlayer(index, name)}
          />
        ))}
      </div>
    </fieldset>
  );
}

function RulesFields({ state, run }: Omit<PanelProps, 'busy'>) {
  const configure = (config: Partial<DraftConfig>) => run({ type: 'configure', config });
  return (
    <fieldset className="fieldset">
      <legend className="fieldset__legend">Draft rules</legend>
      <div className="form-grid">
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
    </fieldset>
  );
}
