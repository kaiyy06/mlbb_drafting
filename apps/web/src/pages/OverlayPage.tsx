import { useEffect } from 'react';
import { DraftBoard } from '../components/DraftBoard';
import { useDraftRoom } from '../lib/useDraftRoom';

interface OverlayPageProps {
  roomId: string;
}

/**
 * Read-only view for OBS (Browser Source) or a captured Chrome window. The page
 * background is transparent so it can sit on top of the stream scene.
 */
export function OverlayPage({ roomId }: OverlayPageProps) {
  const { state, fatalError, clockOffset } = useDraftRoom(roomId);

  useEffect(() => {
    document.body.classList.add('is-overlay');
    return () => document.body.classList.remove('is-overlay');
  }, []);

  if (fatalError) {
    return <p className="overlay-message">{fatalError}</p>;
  }
  if (!state) return null;

  return (
    <main className="overlay">
      <DraftBoard state={state} clockOffset={clockOffset} variant="overlay" />
    </main>
  );
}
