import { forwardRef, type ComponentProps } from 'react';
import { Link, useLocation, useNavigate, type NavigateOptions } from 'react-router';
import { preloadRoute } from '@/lib/routePreload';
import type { StackState } from './useStackBack';

/**
 * A link that pushes a layer. It records where it was pushed from (so the back
 * button can pop instead of re-pushing the parent) and warms the layer's chunk
 * on pointerdown, so a push never shows a skeleton.
 */
const PushLink = forwardRef<HTMLAnchorElement, ComponentProps<typeof Link>>(({ to, state, onPointerDown, onFocus, ...props }, ref) => {
  const { pathname } = useLocation();
  const path = typeof to === 'string' ? to : to.pathname ?? '';
  return (
    <Link
      ref={ref}
      to={to}
      state={{ stackParent: pathname, ...(state as object) } satisfies StackState}
      onPointerDown={(e) => {
        preloadRoute(path);
        onPointerDown?.(e);
      }}
      onFocus={(e) => {
        preloadRoute(path);
        onFocus?.(e);
      }}
      {...props}
    />
  );
});
PushLink.displayName = 'PushLink';

/** Imperative push, for a button that navigates (a row with its own handler). */
export function usePush() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (to: string, options?: NavigateOptions) => {
    preloadRoute(to);
    navigate(to, { ...options, state: { stackParent: pathname, ...(options?.state as object) } satisfies StackState });
  };
}

export default PushLink;
