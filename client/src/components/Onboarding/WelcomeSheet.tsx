import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarCheck, ChartPie, Flame, Plus, SlidersHorizontal, X, type LucideIcon } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { completeOnboarding } from '@/api/onboarding';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { GlassButton } from '@/components/ui/GlassButton';
import { cn } from '@/lib/utils';

/**
 * First-run explainer: a five-step sheet over Today. It opens by itself for an
 * account that has never dismissed it and is replayable from Settings.
 *
 * Each step is one tinted symbol, a title and two lines of copy — an iOS
 * "What's New" page, not a tour of arrows and highlights. The symbol replaces
 * the older hand-drawn scenes, which showed dots and rings that no longer
 * match the screens they describe.
 */

interface Step {
  key: string;
  icon: LucideIcon;
}

const STEPS: Step[] = [
  { key: 'welcome', icon: Flame },
  { key: 'log', icon: Plus },
  { key: 'day', icon: ChartPie },
  { key: 'plan', icon: CalendarCheck },
  { key: 'share', icon: SlidersHorizontal },
];

export default function WelcomeSheet() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const open = useOnboardingStore((s) => s.open);
  const start = useOnboardingStore((s) => s.start);
  const close = useOnboardingStore((s) => s.close);

  const [index, setIndex] = useState(0);
  // Which way the last move went, so the page slides the way the reader travels.
  const [dir, setDir] = useState<1 | -1>(1);
  // /api/me still says onboardingCompleted=false until the next fetch; without
  // this the sheet would spring back the moment the auth store refreshed.
  const autoOpenedRef = useRef(false);

  useEffect(() => {
    if (autoOpenedRef.current || !user || user.onboardingCompleted) return;
    autoOpenedRef.current = true;
    start();
  }, [user, start]);

  // Every opening starts at step one: a replay is a fresh read, not a resume.
  useEffect(() => {
    if (!open) return;
    setIndex(0);
    setDir(1);
  }, [open]);

  const dismiss = useCallback(() => {
    close();
    autoOpenedRef.current = true;
    // A failed write only means it offers itself again next visit, which beats
    // blocking Today behind a retry dialog.
    completeOnboarding().catch(() => {});
  }, [close]);

  const go = useCallback((delta: 1 | -1) => {
    setDir(delta);
    setIndex((i) => Math.min(STEPS.length - 1, Math.max(0, i + delta)));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, go]);

  const step = STEPS[index];
  const isLast = index === STEPS.length - 1;
  const Icon = step.icon;

  // The photo-estimate route only exists with an AI key. Without one the
  // logging step drops the promise in its copy and heading together.
  const aiAvailable = !!user?.hasAiKey || !!user?.hasGlobalAiKey;
  const suffix = step.key === 'log' && !aiAvailable ? 'NoAi' : '';
  const stepKey = (part: string) => `onboarding.steps.${step.key}.${part}${suffix}`;

  return (
    <Sheet
      open={open}
      onClose={dismiss}
      title={t(stepKey('title'))}
      hideTitle
      data-testid="welcome-tour"
      leading={
        <GlassButton aria-label={t('onboarding.close')} onClick={dismiss} data-testid="welcome-tour-close">
          <X aria-hidden="true" className="size-5" strokeWidth={2.25} />
        </GlassButton>
      }
    >
      <div className="mx-auto flex min-h-[min(60dvh,460px)] max-w-md flex-col items-center">
        {/* aria-live outlives the keyed page below: the page is remounted per step (that replays the slide) and a live region that is itself replaced announces nothing. */}
        <div aria-live="polite" className="flex w-full flex-1 flex-col items-center">
          <div
            key={index}
            className={cn(
              'flex flex-1 flex-col items-center justify-center py-6 text-center',
              'motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300',
              dir === 1 ? 'motion-safe:slide-in-from-right-4' : 'motion-safe:slide-in-from-left-4',
            )}
          >
            <span
              className="grid size-24 place-items-center rounded-[28px] bg-tint-soft text-tint"
              role="img"
              aria-label={t(stepKey('art'))}
            >
              <Icon aria-hidden="true" className="size-12" strokeWidth={1.75} />
            </span>
            <p className="mt-6 text-footnote font-semibold uppercase tracking-wide text-label-2">
              {t(`onboarding.steps.${step.key}.eyebrow`)}
            </p>
            {/* The sheet's own (visually hidden) title already names the step for assistive tech. */}
            <p aria-hidden="true" className="mt-1 text-title2 font-bold">{t(stepKey('title'))}</p>
            <p className="mt-3 text-body text-label-2">{t(stepKey('body'))}</p>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-1.5" aria-hidden="true">
          {STEPS.map((s, i) => (
            <span key={s.key} className={cn('size-1.5 rounded-full transition-colors', i === index ? 'bg-tint' : 'bg-fill-2')} />
          ))}
        </div>
        <p className="mt-2 text-footnote tabular-nums text-label-3">
          {t('onboarding.progress', { current: index + 1, total: STEPS.length })}
        </p>

        <div className="mt-4 flex w-full items-center gap-2">
          {index > 0 && (
            <Button variant="gray" size="lg" onClick={() => go(-1)}>
              {t('onboarding.back')}
            </Button>
          )}
          <Button size="lg" className="flex-1" onClick={() => (isLast ? dismiss() : go(1))} data-testid="welcome-tour-next">
            {isLast ? t('onboarding.done') : t('onboarding.next')}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
