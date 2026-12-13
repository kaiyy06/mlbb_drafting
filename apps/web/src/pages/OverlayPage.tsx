import { heroStats } from '@mlbb/engine';
import { useEffect, useMemo } from 'react';
import { useAssetManifest } from '../broadcast/assets';
import { BroadcastBar } from '../broadcast/BroadcastBar';
import { useStageStyle } from '../broadcast/stage';
import { useDraftRoom } from '../lib/useDraftRoom';
import '../broadcast/broadcast.css';

interface OverlayPageProps {
  roomId: string;
}

/**
 * Read-only broadcast view for OBS (Browser Source, 1920x1080) or a captured
 * Chrome window. Everything outside the draft bar is transparent, so the bar can
 * sit over the camera feed.
 */
export function OverlayPage({ roomId }: OverlayPageProps) {
  const { state, fatalError, clockOffset } = useDraftRoom(roomId);
  const assets = useAssetManifest();
  const stageStyle = useStageStyle();
  const history = state?.history;
  const stats = useMemo(() => heroStats(history ?? []), [history]);

  useEffect(() => {
    document.body.classList.add('is-overlay');
    return () => document.body.classList.remove('is-overlay');
  }, []);

  if (fatalError) return <p className="bc-message">{fatalError}</p>;
  if (!state) return null;

  const shared = { state, clockOffset, assets, stats };
  return (
    <>
      <div className="bc-stage bc-stage--back" style={stageStyle}>
        <BroadcastBar layer="back" {...shared} />
      </div>
      <div className="bc-stage bc-stage--front" style={stageStyle}>
        <BroadcastBar layer="front" {...shared} />
      </div>
    </>
  );
}
