export type Route =
  | { name: 'home' }
  | { name: 'admin'; roomId: string }
  | { name: 'overlay'; roomId: string };

const ADMIN_PATH = /^\/admin\/([A-Za-z0-9]{1,16})\/?$/;
const OVERLAY_PATH = /^\/overlay\/([A-Za-z0-9]{1,16})\/?$/;

export function parseRoute(location: Pick<Location, 'pathname'>): Route {
  const admin = ADMIN_PATH.exec(location.pathname);
  if (admin?.[1]) return { name: 'admin', roomId: admin[1].toUpperCase() };
  const overlay = OVERLAY_PATH.exec(location.pathname);
  if (overlay?.[1]) return { name: 'overlay', roomId: overlay[1].toUpperCase() };
  return { name: 'home' };
}

/** The admin key travels in the URL hash, which browsers never send to a server. */
export function adminUrl(roomId: string, adminKey: string): string {
  return `${window.location.origin}/admin/${roomId}#key=${encodeURIComponent(adminKey)}`;
}

export function overlayUrl(roomId: string): string {
  return `${window.location.origin}/overlay/${roomId}`;
}

const storageKey = (roomId: string) => `mlbb-draft:admin-key:${roomId}`;

/**
 * Reads the admin key from the URL hash (then removes it from the address bar so
 * it is not shown on stream) or from local storage.
 */
export function takeAdminKey(roomId: string): string | undefined {
  const hashKey = new URLSearchParams(window.location.hash.slice(1)).get('key');
  if (hashKey) {
    try {
      localStorage.setItem(storageKey(roomId), hashKey);
    } catch {
      // Storage can be unavailable (private mode); the key still works for this visit.
    }
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    return hashKey;
  }
  try {
    return localStorage.getItem(storageKey(roomId)) ?? undefined;
  } catch {
    return undefined;
  }
}
