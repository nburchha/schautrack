import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { haptic } from '@/lib/haptics';
import { ActionSheet } from './ActionSheet';
import type { AlertAction } from './AlertDialog';

// How long a finger must rest before it counts as a long press, and how far it
// may drift (px) before it is a scroll or swipe instead.
const LONG_PRESS_MS = 500;
const SLOP = 8;

/**
 * A context menu for a row: right-click with a mouse, long-press with a
 * finger. The actions open as an action sheet (an alert at desktop width) so
 * the destructive one is never a stray tap away.
 *
 * iOS Safari does not fire `contextmenu` on a long press, so touch is timed by
 * hand. The release of a long press ends in a click on the same element; that
 * one click is swallowed so opening the menu does not also open the row.
 */
export function ContextMenu({ actions, title, children, ...rest }: {
  /** Cancel is added for you. */
  actions: AlertAction[];
  title?: string;
  children: ReactNode;
  'data-testid'?: string;
}) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const swallowClick = useRef(false);

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    origin.current = null;
  };

  const show = () => {
    haptic('select');
    setOpen(true);
  };

  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.pointerType === 'mouse') return; // a mouse has right-click
    origin.current = { x: e.clientX, y: e.clientY };
    timer.current = setTimeout(() => {
      timer.current = null;
      swallowClick.current = true;
      show();
    }, LONG_PRESS_MS);
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const o = origin.current;
    if (o && Math.hypot(e.clientX - o.x, e.clientY - o.y) > SLOP) cancel();
  };

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onPointerLeave={cancel}
      onContextMenu={(e) => {
        e.preventDefault();
        cancel();
        // Android fires this after its own long press, which already opened the menu.
        if (!open) show();
      }}
      onClickCapture={(e) => {
        if (!swallowClick.current) return;
        swallowClick.current = false;
        e.stopPropagation();
        e.preventDefault();
      }}
      // No native link preview / callout competing with the menu on iOS.
      className="[-webkit-touch-callout:none]"
    >
      {children}
      <ActionSheet open={open} onOpenChange={setOpen} title={title} actions={actions} {...rest} />
    </div>
  );
}
