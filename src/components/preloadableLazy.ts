import { lazy, type ComponentType } from 'react';

/**
 * React.lazy that renders synchronously once its module has loaded.
 *
 * Plain `lazy()` always suspends on first render, so a streamed SSR shell
 * contains the Suspense fallback and the real markup arrives later as a hidden
 * chunk swapped in by an inline script — crawlers that don't run JS see
 * "Loading...". Preloaded on the server, the component renders inline.
 *
 * Even then, keep loaded components out of a large Suspense boundary on the
 * server: React 19's streaming renderer outlines big boundaries (fallback in
 * the shell, content swapped in by script) although nothing suspended.
 */
export function preloadableLazy<P extends object>(
  load: () => Promise<{ default: ComponentType<P> }>,
) {
  let loaded: { default: ComponentType<P> } | undefined;
  let pending: Promise<{ default: ComponentType<P> }> | undefined;

  const preload = () =>
    (pending ??= load().then((mod) => {
      loaded = mod;
      return mod;
    }));

  const Component = lazy(() =>
    loaded
      ? // A thenable that resolves synchronously: React reads it without suspending
        ({ then: (resolve: (mod: typeof loaded) => void) => resolve(loaded) } as never)
      : preload(),
  );

  return Object.assign(Component, { preload, isLoaded: () => loaded !== undefined });
}
