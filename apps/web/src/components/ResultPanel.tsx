import type { DraftCommand, DraftState } from '@mlbb/engine';

interface ResultPanelProps {
  state: DraftState;
  busy: boolean;
  run: (command: DraftCommand) => void;
}

/** After the draft: record who won, which feeds the win rates on the overlay, and set up the next game. */
export function ResultPanel({ state, busy, run }: ResultPanelProps) {
  return (
    <section className="panel" aria-labelledby="result-title">
      <h2 id="result-title" className="panel__title">
        Who won game {state.gameNumber}?
      </h2>
      <p className="muted">
        The result goes into this series&apos; hero win rates. The next game starts with an empty draft and the same
        teams. In MLBB the losing team chooses its side, so use Swap sides in setup if they want to change.
      </p>
      <div className="actions">
        <button
          type="button"
          className="button button--blue"
          disabled={busy}
          onClick={() => run({ type: 'nextGame', winner: 'blue' })}
        >
          {state.teams.blue.name} won
        </button>
        <button
          type="button"
          className="button button--red"
          disabled={busy}
          onClick={() => run({ type: 'nextGame', winner: 'red' })}
        >
          {state.teams.red.name} won
        </button>
        <button type="button" className="button" disabled={busy} onClick={() => run({ type: 'nextGame', winner: null })}>
          Next game without a result
        </button>
      </div>
    </section>
  );
}
