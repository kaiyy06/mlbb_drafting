import type { DraftCommand } from '@mlbb/engine';
import { useCallback, useEffect, useState } from 'react';
import { AdminControls } from '../components/AdminControls';
import { DraftBoard, type PickSlotRef } from '../components/DraftBoard';
import { HeroGrid } from '../components/HeroGrid';
import { ResultPanel } from '../components/ResultPanel';
import { MatchFields, SetupPanel } from '../components/SetupPanel';
import { adminUrl, overlayUrl, takeAdminKey } from '../lib/routes';
import { useDraftRoom, type ConnectionStatus } from '../lib/useDraftRoom';

interface AdminPageProps {
  roomId: string;
}

export function AdminPage({ roomId }: AdminPageProps) {
  const [adminKey] = useState(() => takeAdminKey(roomId));
  const { state, role, status, fatalError, clockOffset, send } = useDraftRoom(roomId, adminKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tradeFrom, setTradeFrom] = useState<PickSlotRef | null>(null);

  useEffect(() => {
    if (!error) return;
    const id = window.setTimeout(() => setError(null), 5_000);
    return () => window.clearTimeout(id);
  }, [error]);

  // A trade selection only makes sense during preparation.
  useEffect(() => {
    if (state?.phase !== 'preparation') setTradeFrom(null);
  }, [state?.phase]);

  const run = useCallback(
    (command: DraftCommand) => {
      setBusy(true);
      send(command)
        .then(() => setError(null))
        .catch((err: unknown) => setError(err instanceof Error ? err.message : 'The command failed.'))
        .finally(() => setBusy(false));
    },
    [send],
  );

  const handlePickClick = (slot: PickSlotRef) => {
    if (!tradeFrom || tradeFrom.side !== slot.side) {
      setTradeFrom(slot);
      return;
    }
    if (tradeFrom.index !== slot.index) {
      run({ type: 'swap', side: slot.side, from: tradeFrom.index, to: slot.index });
    }
    setTradeFrom(null);
  };

  const isAdmin = role === 'admin';

  return (
    <div className="admin">
      <header className="admin__header">
        <h1 className="admin__title">
          Room <span className="room-code">{roomId}</span>
        </h1>
        <StatusBadge status={status} />
        <div className="admin__links">
          <CopyButton label="Copy overlay link" value={overlayUrl(roomId)} />
          {adminKey && <CopyButton label="Copy admin link" value={adminUrl(roomId, adminKey)} />}
          <a className="button" href={`/overlay/${roomId}`} target="_blank" rel="noreferrer">
            Open overlay
          </a>
        </div>
      </header>

      {fatalError && (
        <p className="banner banner--error" role="alert">
          {fatalError} <a href="/">Create a new room</a>
        </p>
      )}
      {!fatalError && role === 'viewer' && (
        <p className="banner" role="status">
          This browser has no admin key for room {roomId}, so you can watch but not control the draft. Open the admin
          link you copied when the room was created.
        </p>
      )}

      {state ? (
        <main className="admin__main">
          <DraftBoard
            state={state}
            clockOffset={clockOffset}
            variant="admin"
            selectedPick={tradeFrom}
            onPickClick={isAdmin ? handlePickClick : undefined}
          />

          {isAdmin && <AdminControls state={state} busy={busy} run={run} />}
          {isAdmin && state.phase === 'setup' && <SetupPanel state={state} busy={busy} run={run} />}
          {isAdmin && state.phase === 'drafting' && (
            <HeroGrid state={state} busy={busy} onSelect={(heroId) => run({ type: 'select', heroId })} />
          )}
          {isAdmin && state.phase === 'preparation' && (
            <p className="hint">To trade heroes, click two heroes on the same team.</p>
          )}
          {isAdmin && (state.phase === 'preparation' || state.phase === 'complete') && (
            <ResultPanel state={state} busy={busy} run={run} />
          )}
          {isAdmin && state.phase !== 'setup' && (
            <section className="panel" aria-label="Match details">
              <MatchFields state={state} run={run} />
            </section>
          )}
        </main>
      ) : (
        !fatalError && <p className="muted center">Connecting to room {roomId}…</p>
      )}

      {error && (
        <div className="toast" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}

const STATUS_TEXT: Record<ConnectionStatus, string> = {
  connecting: 'Connecting',
  open: 'Live',
  reconnecting: 'Reconnecting',
  failed: 'Disconnected',
};

function StatusBadge({ status }: { status: ConnectionStatus }) {
  return <span className={`status status--${status}`}>{STATUS_TEXT[status]}</span>;
}

function CopyButton({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1_500);
    return () => window.clearTimeout(id);
  }, [copied]);

  return (
    <button
      type="button"
      className="button"
      onClick={() => {
        navigator.clipboard
          .writeText(value)
          .then(() => setCopied(true))
          .catch(() => window.prompt('Copy this link:', value));
      }}
    >
      {copied ? 'Copied' : label}
    </button>
  );
}
