import type { Side } from '@mlbb/engine';
import { PerspectiveCamera, useGLTF, View } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import { AdditiveBlending, Box3, CanvasTexture, Group, Points, Vector3 } from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/** A hero model drawn into one pick card's artwork area. */
export interface SceneModel {
  /** Unique per hero and slot, so a trade remounts the model in its new card. */
  key: string;
  heroId: string;
  url: string;
  side: Side;
  /** The card element the model is drawn over. */
  track: RefObject<HTMLDivElement | null>;
  /** Local epoch milliseconds when the hero locked in; drives the reveal animation. */
  lockedAt: number;
}

export interface HeroSceneProps {
  models: SceneModel[];
  /** When set, floating particles are drawn over this element (the whole bar). */
  backdrop: RefObject<HTMLDivElement | null> | null;
  onModelError: (heroId: string) => void;
}

const BACKDROP_FPS = 30;
const MODEL_HEIGHT = 2.1;
const REVEAL_SECONDS = 1.4;
const SIDE_COLORS: Record<Side, string> = { blue: '#3fa9ff', red: '#ff4f6a' };

/**
 * One transparent WebGL canvas for the whole overlay. drei's View draws each
 * scene into the screen rectangle of a tracked DOM element, so ten pick cards
 * share a single context. Rendering is on demand: frames are only drawn while
 * something moves (a reveal, or the backdrop at 30 fps).
 */
export default function HeroScene({ models, backdrop, onModelError }: HeroSceneProps) {
  return (
    <Canvas
      className="bc-canvas"
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none' }}
      frameloop="demand"
      dpr={[1, 1.5]}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
    >
      {backdrop && (
        <View track={backdrop as RefObject<HTMLElement>} index={1}>
          <Backdrop />
        </View>
      )}
      {models.map((model) => (
        <View key={model.key} track={model.track as RefObject<HTMLElement>} index={2}>
          <ModelStage model={model} onError={onModelError} />
        </View>
      ))}
    </Canvas>
  );
}

function ModelStage({ model, onError }: { model: SceneModel; onError: (heroId: string) => void }) {
  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0.1, 4.4]} fov={30} />
      <ambientLight intensity={1.2} />
      <directionalLight position={[2, 3, 4]} intensity={2.4} />
      {/* Rim light in the team colour. */}
      <directionalLight position={[-3, 1.5, -2]} intensity={1.6} color={SIDE_COLORS[model.side]} />
      <ModelErrorBoundary onError={() => onError(model.heroId)}>
        <Suspense fallback={null}>
          <HeroModel url={model.url} side={model.side} lockedAt={model.lockedAt} />
        </Suspense>
      </ModelErrorBoundary>
    </>
  );
}

function HeroModel({ url, side, lockedAt }: { url: string; side: Side; lockedAt: number }) {
  // No Draco (its decoder comes from a CDN); Meshopt is decoded locally.
  const { scene } = useGLTF(url, false, true);
  const invalidate = useThree((state) => state.invalidate);
  const group = useRef<Group>(null);

  // Fit every model to the same height and centre it, whatever its export scale.
  const fitted = useMemo(() => {
    const object = cloneSkinned(scene);
    const box = new Box3().setFromObject(object);
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    return { object, scale: MODEL_HEIGHT / Math.max(size.y, 1e-3), offset: center.multiplyScalar(-1) };
  }, [scene]);

  // Turn slightly toward the centre of the bar.
  const facing = side === 'blue' ? 0.35 : -0.35;

  useEffect(() => invalidate(), [invalidate, fitted]);

  useFrame(() => {
    const node = group.current;
    if (!node) return;
    const progress = clamp01((Date.now() - lockedAt) / 1000 / REVEAL_SECONDS);
    node.scale.setScalar(fitted.scale * (0.55 + 0.45 * easeOutBack(progress)));
    node.rotation.y = facing + (1 - easeOutCubic(progress)) * Math.PI * 1.25;
    if (progress < 1) invalidate();
  });

  return (
    <group ref={group}>
      <primitive object={fitted.object} position={fitted.offset} />
    </group>
  );
}

/** Slowly drifting points over the bar for depth. The only part that animates continuously. */
function Backdrop() {
  const invalidate = useThree((state) => state.invalidate);
  const points = useRef<Points>(null);

  const { positions, texture } = useMemo(() => {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 3.4;
      positions[i * 3 + 2] = Math.random() * -4 + 1;
    }
    return { positions, texture: createGlowTexture() };
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  // Capped frame rate, and nothing at all while the page is hidden.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') invalidate();
    }, 1000 / BACKDROP_FPS);
    return () => window.clearInterval(id);
  }, [invalidate]);

  useFrame((state) => {
    const node = points.current;
    if (!node) return;
    const time = state.clock.getElapsedTime();
    node.rotation.y = time * 0.03;
    node.position.y = Math.sin(time * 0.4) * 0.06;
  });

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0, 5]} fov={40} />
      <points ref={points}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={texture}
          color="#5edbff"
          size={0.09}
          sizeAttenuation
          transparent
          opacity={0.75}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </points>
    </>
  );
}

interface BoundaryProps {
  onError: () => void;
  children: ReactNode;
}

/** A broken or missing model hides itself and lets the overlay fall back to 2D art. */
class ModelErrorBoundary extends Component<BoundaryProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    console.warn('Hero model failed to load', error);
    this.props.onError();
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

function createGlowTexture(): CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  }
  return new CanvasTexture(canvas);
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}
