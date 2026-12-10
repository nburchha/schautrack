import { Suspense, useContext, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { animate, motion, useDragControls, useIsPresent, useMotionValue, useReducedMotion, type PanInfo } from 'motion/react';
import { useCoarsePointer } from '@/hooks/useCoarsePointer';
import { isStandalone } from '@/hooks/useInstallPrompt';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { fade, push } from '@/styles/motion';
import { ScrollContainerContext } from './ScrollContainerContext';
import { StackLayerContext, useStackLayer } from './StackLayerContext';
import { StackRootContext } from './StackRootContext';

// Letting go past this share of the width, or faster than this (px/s), goes back.
const BACK_FRACTION = 0.35;
const BACK_VELOCITY = 500;

// What a layer does when it leaves. `systemPop` is AnimatePresence's `custom`.
const leaveSlide = { leave: (systemPop?: boolean) => ({ x: '100%', ...(systemPop ? { transition: { duration: 0 } } : null) }) };
const leaveFade = { leave: (systemPop?: boolean) => ({ opacity: 0, ...(systemPop ? { transition: { duration: 0 } } : null) }) };

/**
 * One pushed page: a fixed overlay with its own scroll box that slides in from
 * the right over the page that pushed it. The page below stays mounted (it keeps
 * its scroll position and state) — it is only made inert while covered, see Page.
 *
 * Standalone touch only: a 20px strip on the left edge drags the layer back, the
 * way UINavigationController's interactive pop does. In a browser tab the
 * system back gesture already exists and would fight it.
 *
 * At desktop width the layer is confined to the content column (the sidebar
 * stays), and reduced motion swaps the slide for a cross-fade.
 */
export default function StackLayer({ children }: { children: ReactNode }) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const backRef = useRef<(() => void) | null>(null);
  const x = useMotionValue(0);
  const dragControls = useDragControls();
  const reduceMotion = useReducedMotion();
  const present = useIsPresent();
  const swipeBack = useCoarsePointer() && isStandalone();
  const [entered, setEntered] = useState(false);
  // Deeper layers sit above shallower ones whatever order their DOM nodes were
  // appended in (a deep link mounts parent and child in one commit, and React
  // appends a nested portal before its parent's).
  const depth = (useStackLayer()?.depth ?? 0) + 1;

  const handleDragEnd = (_: PointerEvent, info: PanInfo) => {
    const width = window.innerWidth;
    if (info.offset.x > width * BACK_FRACTION || info.velocity.x > BACK_VELOCITY) {
      backRef.current?.();
      return;
    }
    void animate(x, 0, push);
  };

  // `exit` is a variant so AnimatePresence can pass `custom` to a layer that is
  // already leaving: true when the system's swipe-back has animated the pop, and
  // the layer must go without a second slide (lib/systemBack, StackOutlet).
  const motionProps = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: 'leave', variants: leaveFade, transition: fade }
    : { initial: { x: '100%' }, animate: { x: 0 }, exit: 'leave', variants: leaveSlide, transition: push };

  // Layers portal into one shared root instead of nesting in the page below:
  // a fixed element inside another layer's scroll box (and its transform while
  // it animates) would be positioned against that box, not the screen.
  const providedRoot = useContext(StackRootContext);
  const root = providedRoot === undefined ? document.body : providedRoot;
  if (!root) return null;

  return createPortal(
    <motion.div
      ref={scrollRef}
      data-stack-layer
      data-state={present && entered ? 'open' : present ? 'opening' : 'closed'}
      {...motionProps}
      onAnimationComplete={() => present && setEntered(true)}
      style={{ x, zIndex: 30 + Math.min(depth, 9) }}
      drag={swipeBack ? 'x' : false}
      dragControls={dragControls}
      dragListener={false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={{ left: 0, right: 0.02 }}
      onDragEnd={handleDragEnd}
      className="fixed inset-0 overflow-y-auto overscroll-contain bg-grouped pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] shadow-[-6px_0_24px_-8px_var(--scrim)] lg:left-[260px]"
    >
      <StackLayerContext.Provider value={{ backRef, depth }}>
        <ScrollContainerContext.Provider value={scrollRef}>
          {/* A layer's page is a lazy chunk: the frame (and its slide) is already
              on screen while it loads, so show the skeleton inside it. */}
          <Suspense fallback={<div className="mx-auto max-w-[680px] px-4 pt-[calc(60px+env(safe-area-inset-top))]"><PageSkeleton /></div>}>{children}</Suspense>
        </ScrollContainerContext.Provider>
      </StackLayerContext.Provider>
      {swipeBack && (
        <div
          aria-hidden="true"
          data-testid="stack-edge"
          className="fixed inset-y-0 left-0 z-50 w-5 touch-pan-y"
          onPointerDown={(e) => dragControls.start(e)}
        />
      )}
    </motion.div>,
    root,
  );
}
