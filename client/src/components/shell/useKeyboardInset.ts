import { useEffect, useState } from 'react';
import { useCoarsePointer } from '@/hooks/useCoarsePointer';

/**
 * Publishes the on-screen keyboard's height as `--kb-inset` on <html>.
 *
 * iOS Safari does not resize the layout viewport when the keyboard opens — only
 * the visual viewport shrinks — so a bottom-anchored sheet or bar would sit
 * behind it. Sheets, the toast stack and the basket bar add `var(--kb-inset)` to
 * their bottom offset. Mounted once, in the authenticated shell.
 */
export function useKeyboardInset(): void {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    const update = () => {
      const inset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      // Small deltas are browser chrome (address bar), not a keyboard.
      root.style.setProperty('--kb-inset', inset > 80 ? `${inset}px` : '0px');
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      root.style.removeProperty('--kb-inset');
    };
  }, []);
}

const TEXT_INPUT = /^(text|search|email|password|tel|url|number|date|time|datetime-local|month|week)$/;

function isTextEntry(el: Element | null): boolean {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) return TEXT_INPUT.test(el.type);
  return (el as HTMLElement).isContentEditable === true;
}

/** True while a text field has focus on a touch device (the keyboard is up): the tab bar steps aside. */
export function useKeyboardOpen(): boolean {
  const coarse = useCoarsePointer();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!coarse) {
      setOpen(false);
      return;
    }
    const check = () => setOpen(isTextEntry(document.activeElement));
    const onOut = () => setTimeout(check, 0);
    document.addEventListener('focusin', check);
    document.addEventListener('focusout', onOut);
    return () => {
      document.removeEventListener('focusin', check);
      document.removeEventListener('focusout', onOut);
    };
  }, [coarse]);
  return open;
}
