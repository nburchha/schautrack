import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useOutlet } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import { push, PARENT_SHIFT } from '@/styles/motion';
import { isSystemPop } from '@/lib/systemBack';
import { NavBar, LargeTitle } from './NavBar';
import StackOutlet from './StackOutlet';
import { useScrollContainer } from './ScrollContainerContext';
import { useStackLayer } from './StackLayerContext';
import { useStackBack } from './useStackBack';

/**
 * The frame every screen sits in: nav bar, optional large title, a readable
 * content column, and — below it — the StackOutlet that shows whatever layer
 * this page pushed. While a layer covers the page, the page is inert and hidden
 * from assistive tech (VoiceOver would otherwise read the page under the sheet
 * of paper), slid back 30% and dimmed for the length of the push.
 *
 *   <Page largeTitle="Today" trailing={…}>        a tab root
 *   <Page title="Account" backTo="/settings">     a pushed page
 *   <Page largeTitle={name} backTo="/today">      a pushed page with a collapsing title
 */
export function Page({ title, largeTitle, titleTestId, backTo, backLabel, leading, trailing, children, className, ...rest }: {
  /** Inline title, always visible. */
  title?: string;
  /** Large title that collapses into the bar on scroll. */
  largeTitle?: string;
  /** test id of the large title heading */
  titleTestId?: string;
  /** Parent path: shows a back button and is where an unmatched history falls back to. */
  backTo?: string;
  backLabel?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
  className?: string;
  'data-testid'?: string;
}) {
  const hasChild = useOutlet() != null;
  const reduceMotion = useReducedMotion();
  const layer = useStackLayer();
  const container = useScrollContainer();
  const goBack = useStackBack(backTo ?? '/');
  const barRef = useRef<HTMLElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [scrolled, setScrolled] = useState(false);

  // Let the enclosing layer's edge swipe use the same back as the bar's button.
  useEffect(() => {
    if (layer && backTo) layer.backRef.current = goBack;
  }, [layer, backTo, goBack]);

  // The bar turns to glass once the sentinel has scrolled out above it.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const bar = largeTitle ? (barRef.current?.offsetHeight ?? 52) : 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        const top = entry.rootBounds?.top ?? 0;
        setScrolled(!entry.isIntersecting && entry.boundingClientRect.top < top);
      },
      { root: container?.current ?? null, rootMargin: `-${bar}px 0px 0px 0px`, threshold: [0, 1] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [container, largeTitle]);

  const shift = reduceMotion ? 0 : PARENT_SHIFT * 100;

  return (
    <>
      <motion.div
        data-stack-content
        inert={hasChild || undefined}
        aria-hidden={hasChild || undefined}
        initial={false}
        animate={{ x: hasChild ? `${shift}%` : 0, opacity: hasChild ? 0.6 : 1 }}
        // A pop the system already animated: spring nothing, the page below is just there.
        transition={reduceMotion || isSystemPop() ? { duration: 0 } : push}
      >
        {!largeTitle && <div ref={sentinelRef} aria-hidden="true" className="-mb-px h-px" />}
        <NavBar
          ref={barRef}
          title={title ?? largeTitle}
          alwaysTitle={!largeTitle}
          scrolled={scrolled}
          onBack={backTo ? goBack : undefined}
          backLabel={backLabel}
          leading={leading}
          trailing={trailing}
        />
        {largeTitle && (
          <>
            <LargeTitle data-testid={titleTestId}>{largeTitle}</LargeTitle>
            <div ref={sentinelRef} aria-hidden="true" className="-mt-px h-px" />
          </>
        )}
        <div
          className={cn(
            'mx-auto w-full max-w-[680px] px-4 pb-[calc(120px+env(safe-area-inset-bottom))] pt-2 min-[428px]:px-5 lg:pb-16',
            className,
          )}
          {...rest}
        >
          {children}
        </div>
      </motion.div>
      <StackOutlet />
    </>
  );
}

export default Page;
