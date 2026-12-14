import { useLayoutEffect, useState } from 'react';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    // Merge objects so settings added later get their defaults
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? { ...fallback, ...parsed }
      : parsed;
  } catch {
    return fallback;
  }
}

/**
 * useState backed by localStorage; re-reads when `key` changes.
 *
 * The first render always uses `fallback`, like the server does, so a
 * server-rendered page hydrates without a mismatch (which would make React
 * discard the SSR markup and re-render the island). Stored values are applied
 * in a layout effect, before the browser paints.
 */
export function usePersistentState<T>(key: string, fallback: T) {
  const [state, setState] = useState<T>(fallback);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  useLayoutEffect(() => {
    setState(read(key, fallback));
    setLoadedKey(key);
    // fallback is a default value, not a dependency
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useLayoutEffect(() => {
    // Don't overwrite storage with defaults before it has been read
    if (loadedKey !== key) return;
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // storage unavailable — keep working in memory
    }
  }, [key, loadedKey, state]);

  return [loadedKey === key ? state : fallback, setState] as const;
}
