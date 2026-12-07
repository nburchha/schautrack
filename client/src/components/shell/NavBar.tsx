import { forwardRef, type ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { haptic } from '@/lib/haptics';

/**
 * The 44pt navigation bar (plus the status-bar inset). Transparent at rest; once
 * the page has scrolled under it, it takes the glass material, a hairline, and
 * the inline title. `scrolled` is driven by an IntersectionObserver in Page, not
 * a scroll listener, so scrolling never runs JS on this path.
 */
export const NavBar = forwardRef<HTMLElement, {
  title?: string;
  /** Show the inline title even at rest (pages with no large title). */
  alwaysTitle?: boolean;
  scrolled: boolean;
  onBack?: () => void;
  backLabel?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
}>(({ title, alwaysTitle, scrolled, onBack, backLabel, leading, trailing }, ref) => {
  const { t } = useTranslation('common');
  const showTitle = alwaysTitle || scrolled;
  return (
    <header
      ref={ref}
      data-scrolled={scrolled}
      className={cn(
        'sticky top-0 z-20 flex min-h-[calc(52px+env(safe-area-inset-top))] items-center justify-between gap-2 px-3 pt-[env(safe-area-inset-top)]',
        scrolled ? 'material-chrome rounded-none border-x-0 border-t-0 shadow-none' : 'bg-grouped',
      )}
    >
      <div className="z-10 flex min-w-11 items-center justify-start gap-2">
        {onBack && (
          <button
            type="button"
            data-testid="nav-back"
            aria-label={t('actions.back')}
            onClick={() => {
              haptic('tap');
              onBack();
            }}
            className="press-fade -ml-1 flex h-11 items-center gap-0.5 rounded-full pl-1 pr-3 text-body text-tint"
          >
            <ChevronLeft aria-hidden="true" className="size-7" strokeWidth={2.25} />
            <span className="max-w-[40vw] truncate">{backLabel ?? t('actions.back')}</span>
          </button>
        )}
        {leading}
      </div>
      <div
        aria-hidden={!showTitle || undefined}
        className={cn(
          'pointer-events-none absolute inset-x-24 bottom-0 flex h-[52px] items-center justify-center transition-opacity duration-150',
          showTitle ? 'opacity-100' : 'opacity-0',
        )}
      >
        <span className="truncate text-headline">{title}</span>
      </div>
      <div className="z-10 flex min-w-11 items-center justify-end gap-2">{trailing}</div>
    </header>
  );
});
NavBar.displayName = 'NavBar';

/** The 34pt bold title at the top of a page; collapses into the NavBar as the page scrolls. */
export function LargeTitle({ children, 'data-testid': testId }: { children: ReactNode; 'data-testid'?: string }) {
  return <h1 data-testid={testId} className="px-4 pb-3 pt-1 text-large-title text-label [overflow-wrap:anywhere] min-[428px]:px-5">{children}</h1>;
}
