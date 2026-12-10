export const CURRENT_APP_VERSION =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

const RELOAD_GUARD_KEY = 'chef_pop_reloaded_ver';

export function reloadWithVersionBust(nextVersion: string): void {
  try {
    window.sessionStorage.setItem(RELOAD_GUARD_KEY, nextVersion);
  } catch {
    // ignore storage errors
  }
  const url = new URL(window.location.href);
  url.searchParams.set('_v', nextVersion);
  window.location.replace(url.toString());
}

export async function fetchLatestAppVersion(): Promise<string | null> {
  if (typeof window === 'undefined' || CURRENT_APP_VERSION === 'dev') return null;
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { version?: unknown };
    if (typeof data?.version !== 'string' || !data.version.trim()) return null;
    const latest = data.version.trim();
    if (latest === CURRENT_APP_VERSION) {
      try {
        if (window.sessionStorage.getItem(RELOAD_GUARD_KEY) === latest) {
          window.sessionStorage.removeItem(RELOAD_GUARD_KEY);
        }
      } catch {
        // ignore
      }
      return null;
    }
    try {
      const urlVer = new URLSearchParams(window.location.search).get('_v');
      if (urlVer === latest || window.sessionStorage.getItem(RELOAD_GUARD_KEY) === latest) {
        return null;
      }
    } catch {
      const urlVer = new URLSearchParams(window.location.search).get('_v');
      if (urlVer === latest) return null;
    }
    return latest;
  } catch {
    return null;
  }
}
