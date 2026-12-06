import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, animate, motion, useDragControls, useMotionValue, useReducedMotion, type MotionStyle, type PanInfo } from 'motion/react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { haptic } from '@/lib/haptics';
import { useIsDesktop } from '@/hooks/useIsDesktop';
import { cn } from '@/lib/utils';
import { fade, sheet as sheetSpring } from '@/styles/motion';
import { GlassButton } from './GlassButton';

// Past this drag distance (px) or release speed (px/s) a swipe-down dismisses.
const DISMISS_DISTANCE = 100;
const DISMISS_VELOCITY = 500;
// Dragging a medium sheet up this far (px) or this fast opens it fully.
const EXPAND_DISTANCE = 60;
const EXPAND_VELOCITY = 400;

export type Detent = 'medium' | 'large';

/**
 * iOS 26 sheet: inset 8px from the screen edges, 34px corners, a grabber, a
 * title bar with a glass close button. It can rest at a `medium` (half screen)
 * or `large` detent and be dragged between them or down to dismiss.
 *
 * At `lg` it becomes a centered 540px form sheet. The panel is solid — sheets
 * never blur — and the scrim only dims.
 *
 * Built on Radix Dialog, so focus is trapped, siblings are aria-hidden, Escape
 * dismisses only the top layer, and focus returns to what opened it. Children
 * unmount once the exit animation ends.
 */
export function Sheet({ open, onClose, title, hideTitle, detents = ['large'], leading, trailing, children, className, ...rest }: {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** Keep the accessible name but draw no visible title (a sheet whose content has its own heading). */
  hideTitle?: boolean;
  /** Resting positions, first = initial. ['medium', 'large'] opens at half height and can be pulled up. */
  detents?: Detent[];
  /** Replaces the close button on the leading side (SheetStack puts Back here). */
  leading?: ReactNode;
  /** Right side of the title bar (a "Done" or "Log" action). */
  trailing?: ReactNode;
  children: ReactNode;
  className?: string;
  'data-testid'?: string;
}) {
  const { t } = useTranslation('common');
  const isDesktop = useIsDesktop();
  const reduceMotion = useReducedMotion();
  const dragControls = useDragControls();
  const y = useMotionValue(0);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [detent, setDetent] = useState<Detent>(detents[0] ?? 'large');
  const [offset, setOffset] = useState(0); // px the panel is pushed down at the medium detent
  const canMedium = detents.includes('medium');

  // Reset to the first detent every time the sheet opens.
  useEffect(() => {
    if (open) setDetent(detents[0] ?? 'large');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-arm on open only
  }, [open]);

  const measure = useCallback(() => {
    const panel = panelRef.current;
    if (!panel || isDesktop || !canMedium) return 0;
    const full = panel.offsetHeight;
    const medium = Math.round(window.innerHeight * 0.5);
    return Math.max(0, full - medium);
  }, [isDesktop, canMedium]);

  const snapY = useCallback((d: Detent, off: number) => (d === 'medium' ? off : 0), []);

  // How far the medium detent sits below the large one. Measured before paint so
  // the panel opens straight at its detent.
  useLayoutEffect(() => {
    if (open && !isDesktop) setOffset(measure());
  }, [open, detent, isDesktop, measure]);

  // The resting position is a declarative `animate` target rather than imperative
  // controls: controls started before the panel has registered are silently
  // dropped, which left the sheet parked off-screen under its scrim. Only the
  // spring-back after a release that changed nothing needs an explicit animation.
  const restY = snapY(detent, offset);

  const handleDragEnd = (_: PointerEvent, info: PanInfo) => {
    const pos = snapY(detent, offset) + info.offset.y;
    const down = info.offset.y;
    const fastDown = info.velocity.y > DISMISS_VELOCITY;
    const fastUp = info.velocity.y < -EXPAND_VELOCITY;
    if (detent === 'large') {
      if (down > DISMISS_DISTANCE || fastDown) {
        if (canMedium) {
          haptic('select');
          setDetent('medium');
          return;
        }
        haptic('tap');
        onClose();
        return;
      }
    } else {
      if (down > DISMISS_DISTANCE || fastDown || pos > offset + DISMISS_DISTANCE) {
        haptic('tap');
        onClose();
        return;
      }
      if (-down > EXPAND_DISTANCE || fastUp) {
        haptic('select');
        setDetent('large');
        return;
      }
    }
    void animate(y, restY, reduceMotion ? { duration: 0 } : sheetSpring);
  };

  const panelMotion = isDesktop
    ? {
        initial: { opacity: 0, scale: 0.97 },
        animate: { opacity: 1, scale: 1, y: 0 },
        exit: { opacity: 0, scale: 0.97 },
        transition: reduceMotion ? { duration: 0 } : fade,
      }
    : {
        initial: { y: '100%' },
        animate: { y: restY },
        transition: reduceMotion ? { duration: 0 } : sheetSpring,
        exit: { y: '100%', transition: reduceMotion ? { duration: 0 } : { type: 'spring' as const, duration: 0.35, bounce: 0 } },
      };

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-[200] bg-scrim"
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.2 }}
              />
            </Dialog.Overlay>
            <div className="pointer-events-none fixed inset-0 z-[200] flex items-end justify-center lg:items-center">
              <Dialog.Content
                asChild
                forceMount
                aria-label={title}
                aria-describedby={undefined}
                onEscapeKeyDown={(e) => {
                  // Another layer (the scanners) handles its own Escape.
                  if (document.querySelector('[data-modal-layer]')) e.preventDefault();
                }}
              >
                <motion.div
                  ref={panelRef}
                  {...panelMotion}
                  drag={isDesktop ? false : 'y'}
                  dragControls={dragControls}
                  dragListener={false}
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={{ top: canMedium ? 0.15 : 0, bottom: 0.7 }}
                  onDragEnd={handleDragEnd}
                  style={{ y, '--detent-offset': `${detent === 'medium' ? offset : 0}px` } as unknown as MotionStyle}
                  className={cn(
                    'pointer-events-auto flex w-[calc(100%-16px)] flex-col overflow-hidden bg-elevated text-label outline-none',
                    'h-[calc(100dvh-env(safe-area-inset-top)-18px-env(safe-area-inset-bottom))] mb-[calc(8px+env(safe-area-inset-bottom))] rounded-sheet shadow-sheet',
                    'lg:mb-0 lg:h-auto lg:max-h-[85dvh] lg:w-[540px] lg:rounded-form lg:shadow-modal',
                    className,
                  )}
                  {...rest}
                >
                  {/* The strip you drag by: grabber, close, title. Content scrolls and taps freely below it. */}
                  <div
                    data-testid="sheet-drag-handle"
                    className="shrink-0 touch-none px-3 pt-2 lg:cursor-default"
                    onPointerDown={(e) => { if (!isDesktop) dragControls.start(e); }}
                  >
                    <div className="mx-auto h-[5px] w-9 rounded-full bg-label-3 lg:hidden" aria-hidden="true" />
                    <div className="relative flex min-h-[52px] items-center justify-between gap-2 py-1.5">
                      <div className="z-10 flex min-w-11 justify-start">
                        {leading ?? (
                          <Dialog.Close asChild>
                            <GlassButton aria-label={t('actions.close')} data-testid="sheet-close">
                              <X aria-hidden="true" className="size-5" strokeWidth={2.25} />
                            </GlassButton>
                          </Dialog.Close>
                        )}
                      </div>
                      <Dialog.Title
                        className={cn(
                          'pointer-events-none absolute inset-x-14 truncate text-center text-headline',
                          hideTitle && 'sr-only',
                        )}
                      >
                        {title}
                      </Dialog.Title>
                      <div className="z-10 flex min-w-11 justify-end">{trailing}</div>
                    </div>
                  </div>
                  <div
                    data-sheet-scroll
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(16px+var(--detent-offset,0px)+var(--kb-inset,0px))]"
                  >
                    {children}
                  </div>
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
