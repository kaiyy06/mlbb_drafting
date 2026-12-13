import { useEffect, useState, type CSSProperties } from 'react';

/** The overlay is laid out for a 1080p broadcast frame and scaled to fit the window. */
export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

function measure(): CSSProperties {
  const scale = Math.min(window.innerWidth / STAGE_WIDTH, window.innerHeight / STAGE_HEIGHT);
  const x = (window.innerWidth - STAGE_WIDTH * scale) / 2;
  const y = (window.innerHeight - STAGE_HEIGHT * scale) / 2;
  return {
    width: STAGE_WIDTH,
    height: STAGE_HEIGHT,
    transform: `translate(${x}px, ${y}px) scale(${scale})`,
  };
}

/** Style for a fixed 1920x1080 layer, letterboxed and scaled to the current window. */
export function useStageStyle(): CSSProperties {
  const [style, setStyle] = useState(measure);
  useEffect(() => {
    const update = () => setStyle(measure());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return style;
}
