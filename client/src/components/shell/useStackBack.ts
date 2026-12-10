import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { markAppBack } from '@/lib/systemBack';

/** Router state PushLink / usePush attach, naming the page that pushed this one. */
export interface StackState {
  stackParent?: string;
}

/**
 * Go back one layer. When this layer was pushed from `parentPath` in this
 * session the browser history has the parent right behind it, so `navigate(-1)`
 * is a true back (and the forward button still works). On a deep link or cold
 * start there is nothing behind, so it replaces with the parent instead of
 * leaving the app.
 */
export function useStackBack(parentPath: string) {
  const navigate = useNavigate();
  const location = useLocation();
  return useCallback(() => {
    const state = location.state as StackState | null;
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (state?.stackParent === parentPath && idx > 0) {
      // Ours, so the pop it causes animates — see lib/systemBack.
      markAppBack();
      navigate(-1);
    }
    else navigate(parentPath, { replace: true });
  }, [navigate, location.state, parentPath]);
}
