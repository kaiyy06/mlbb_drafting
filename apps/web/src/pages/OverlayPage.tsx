import { heroStats, SIDES, type DraftState } from '@mlbb/engine';
import { createRef, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useAssetManifest, type AssetManifest } from '../broadcast/assets';
import { BroadcastBar, pickSlotKey } from '../broadcast/BroadcastBar';
import type { SceneModel } from '../broadcast/HeroScene';
import { useStageStyle } from '../broadcast/stage';
import { useDraftRoom } from '../lib/useDraftRoom';
import '../broadcast/broadcast.css';

// Three.js is only downloaded by the overlay, and only when 3D is on.
const HeroScene = lazy(() => import('../broadcast/HeroScene'));

/**
 * `?fx=full` (default): hero models and the particle backdrop.
 * `?fx=lite`: hero models only, so the GPU idles between picks.
 * `?fx=off`: no WebGL at all.
 */
type Effects = 'full' | 'lite' | 'off';

const MAX_PICKS_PER_SIDE = 5;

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
  const [effects] = useState(readEffects);
  const [failedModels, setFailedModels] = useState<ReadonlySet<string>>(() => new Set());
  const barRef = useRef<HTMLDivElement>(null);
  const [visualRefs] = useState(createVisualRefs);

  const history = state?.history;
  const stats = useMemo(() => heroStats(history ?? []), [history]);

  const models = useMemo(
    () =>
      state && effects !== 'off'
        ? sceneModels(state, assets, visualRefs, clockOffset).filter((model) => !failedModels.has(model.heroId))
        : [],
    [state, effects, assets, visualRefs, clockOffset, failedModels],
  );
  const modelHeroes = useMemo(() => new Set(models.map((model) => model.heroId)), [models]);

  const handleModelError = useCallback((heroId: string) => {
    setFailedModels((previous) => new Set(previous).add(heroId));
  }, []);

  useEffect(() => {
    document.body.classList.add('is-overlay');
    return () => document.body.classList.remove('is-overlay');
  }, []);

  if (fatalError) return <p className="bc-message">{fatalError}</p>;
  if (!state) return null;

  const shared = { state, clockOffset, assets, stats, modelHeroes };
  return (
    <>
      <div className="bc-stage bc-stage--back" style={stageStyle}>
        <BroadcastBar layer="back" {...shared} visualRefs={visualRefs} barRef={barRef} />
      </div>
      {effects !== 'off' && (
        <Suspense fallback={null}>
          <HeroScene
            models={models}
            backdrop={effects === 'full' ? barRef : null}
            onModelError={handleModelError}
          />
        </Suspense>
      )}
      <div className="bc-stage bc-stage--front" style={stageStyle}>
        <BroadcastBar layer="front" {...shared} />
      </div>
    </>
  );
}

function readEffects(): Effects {
  const value = new URLSearchParams(window.location.search).get('fx');
  return value === 'off' || value === 'lite' ? value : 'full';
}

function createVisualRefs(): Record<string, RefObject<HTMLDivElement | null>> {
  const refs: Record<string, RefObject<HTMLDivElement | null>> = {};
  for (const side of SIDES) {
    for (let slot = 0; slot < MAX_PICKS_PER_SIDE; slot++) {
      refs[pickSlotKey(side, slot)] = createRef<HTMLDivElement>();
    }
  }
  return refs;
}

/** Every picked hero that has a model file, placed over its current pick card. */
function sceneModels(
  state: DraftState,
  assets: AssetManifest,
  visualRefs: Record<string, RefObject<HTMLDivElement | null>>,
  clockOffset: number,
): SceneModel[] {
  const models: SceneModel[] = [];
  for (const side of SIDES) {
    state.picks[side].forEach((heroId, slot) => {
      const url = heroId ? assets.models[heroId] : undefined;
      const track = visualRefs[pickSlotKey(side, slot)];
      if (!heroId || !url || !track) return;
      const record = state.log.find((entry) => entry.kind === 'pick' && entry.heroId === heroId);
      models.push({
        key: `${side}-${slot}-${heroId}`,
        heroId,
        url,
        side,
        track,
        // Server time to local time, so the reveal lines up with the lock-in flash.
        lockedAt: (record?.at ?? Date.now() + clockOffset) - clockOffset,
      });
    });
  }
  return models;
}
