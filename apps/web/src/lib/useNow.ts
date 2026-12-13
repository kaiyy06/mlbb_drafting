import { useEffect, useState } from 'react';

/**
 * Current server-corrected time, refreshed on an interval. Use it only in small
 * leaf components (like the countdown) so the rest of the page does not re-render.
 */
export function useNow(clockOffset: number, intervalMs = 200): number {
  const [now, setNow] = useState(() => Date.now() + clockOffset);
  useEffect(() => {
    setNow(Date.now() + clockOffset);
    const id = window.setInterval(() => setNow(Date.now() + clockOffset), intervalMs);
    return () => window.clearInterval(id);
  }, [clockOffset, intervalMs]);
  return now;
}
