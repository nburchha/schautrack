import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls, useReducedMotion, type PanInfo } from 'motion/react';
import { haptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';

// Past this drag distance (px) or release speed (px/s) a swipe-down dismisses.
const DISMISS_DISTANCE = 100;
const DISMISS_VELOCITY = 500;

const DESKTOP_QUERY = '(min-width: 1024px)';

function subscribeDesktop(cb: () => void) {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  const mql = window.matchMedia(DESKTOP_QUERY);
  mql.addEventListener('change', cb);
  return () => mql.removeEventListener('change', cb);
}

// matchMedia is missing in some non-browser environments (jsdom); treat those as mobile.
function getDesktop() {
  return typeof window.matchMedia === 'function' && window.matchMedia(DESKTOP_QUERY).matches;
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribeDesktop, getDesktop, () => false);
}

// Bottom sheet on mobile (springs up, swipe down to dismiss), centered dialog on
// desktop. Children keep their state across open/close only if the parent keeps
// them mounted; Sheet itself unmounts its subtree once the exit animation ends.
export function Sheet({ open, onClose, title, children }: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const dragControls = useDragControls();
  const isDesktop = useIsDesktop();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // The AI and barcode scanners open on top of this sheet and handle their
      // own Escape. This listener is on the document, so without the guard one
      // press would dismiss the scanner and the sheet under it in one go.
      // Checked in the capture phase: by the time a bubble-phase handler runs,
      // the scanner has already unmounted and there is nothing left to detect.
      if (document.querySelector('[data-modal-layer]')) return;
      onClose();
    };
    document.addEventListener('keydown', onKey, true);
    panelRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey, true);
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  const handleDragEnd = (_: PointerEvent, info: PanInfo) => {
    if (info.offset.y > DISMISS_DISTANCE || info.velocity.y > DISMISS_VELOCITY) {
      haptic('tap');
      onClose();
    }
  };

  const spring = reduceMotion ? { duration: 0 } : { type: 'spring' as const, stiffness: 420, damping: 38 };
  const panelMotion = isDesktop
    ? {
        initial: { opacity: 0, scale: 0.97 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 0.97 },
        transition: { duration: reduceMotion ? 0 : 0.15 },
      }
    : {
        initial: { y: '100%' },
        animate: { y: 0 },
        exit: { y: '100%' },
        transition: spring,
      };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div key="sheet" className="fixed inset-0 z-[200]">
          <motion.div
            className="absolute inset-0 bg-black/60"
            onClick={onClose}
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
          />
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            {...panelMotion}
            // Dragging starts only from the handle/title strip below, so a scroll
            // or a tap inside the form is never mistaken for a dismiss gesture.
            drag={isDesktop ? false : 'y'}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={handleDragEnd}
            className={cn(
              'absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto overscroll-contain rounded-t-[20px] border-t border-white/10 bg-[#131b36] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] outline-none shadow-[0_-16px_60px_rgba(0,0,0,0.55)]',
              'lg:inset-x-auto lg:bottom-auto lg:left-1/2 lg:top-1/2 lg:w-full lg:max-w-md lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-2xl lg:border lg:pb-4',
            )}
          >
            <div
              className="-mx-4 -mt-4 mb-1 cursor-grab touch-none px-4 pt-4 pb-2 lg:hidden"
              onPointerDown={(e) => dragControls.start(e)}
              data-testid="sheet-drag-handle"
            >
              <div className="mx-auto h-1 w-9 rounded-full bg-border" aria-hidden="true" />
            </div>
            {title && <h2 className="mb-3 font-display text-base font-bold">{title}</h2>}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
