import { Suspense, type ComponentType } from 'react';
import { lazyRoute } from './lazyRoute';
import { useEverTrue } from './useEverTrue';

/**
 * A code-split sheet or dialog that takes an `open` prop.
 *
 * The chunk is not part of the first screen: nothing is requested until the
 * sheet is first opened (or the browser is idle and `preloadFor` matches the
 * current tab, so the first tap does not wait). After that it stays mounted,
 * so its exit animation and its state behave as for any other sheet.
 */
export function onDemand<P extends { open: boolean }>(
  factory: () => Promise<{ default: ComponentType<P> }>,
  preloadFor?: RegExp,
) {
  const Lazy = lazyRoute(factory, preloadFor) as ComponentType<P>;
  return function OnDemand(props: P) {
    const mounted = useEverTrue(props.open);
    if (!mounted) return null;
    return (
      <Suspense fallback={null}>
        <Lazy {...props} />
      </Suspense>
    );
  };
}
