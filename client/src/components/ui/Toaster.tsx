import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToastStore } from '@/stores/toastStore';
import { cn } from '@/lib/utils';

const ICON = { success: CheckCircle2, error: AlertCircle, info: Info } as const;
const ICON_TONE = { success: 'text-green', error: 'text-red', info: 'text-tint' } as const;

/**
 * Toasts as a glass HUD capsule above the tab bar (bottom-center; bottom-right
 * clear of the corner at desktop width). The live-region container is always
 * rendered so screen readers observe it before toasts are inserted. Non-error
 * toasts inherit polite; error toasts override to an assertive alert.
 */
export default function Toaster() {
  const { t } = useTranslation('common');
  const { toasts, removeToast, pauseToast, resumeToast } = useToastStore();

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(96px+env(safe-area-inset-bottom)+var(--kb-inset,0px))] z-[400] flex flex-col items-center gap-2 px-4 lg:bottom-8"
    >
      {toasts.map((toast) => {
        const Icon = ICON[toast.type];
        return (
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : undefined}
            aria-live={toast.type === 'error' ? 'assertive' : undefined}
            data-testid="toast"
            data-type={toast.type}
            onMouseEnter={() => pauseToast(toast.id)}
            onMouseLeave={() => resumeToast(toast.id)}
            onFocus={() => pauseToast(toast.id)}
            onBlur={() => resumeToast(toast.id)}
            className={cn(
              'material-chrome pointer-events-auto flex max-w-[min(28rem,100%)] items-center gap-3 rounded-full py-2 pl-4 pr-2 text-subheadline text-label',
              'animate-in fade-in slide-in-from-bottom-4',
            )}
          >
            <Icon aria-hidden="true" className={cn('size-5 shrink-0', ICON_TONE[toast.type])} strokeWidth={2.25} />
            <span className="min-w-0 flex-1 py-1">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="press-fade shrink-0 rounded-full px-3 py-1.5 text-subheadline font-semibold text-tint"
                onClick={(e) => {
                  e.stopPropagation();
                  toast.action?.onClick();
                  removeToast(toast.id);
                }}
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              aria-label={t('toaster.dismiss')}
              className="press-fade grid size-8 shrink-0 place-items-center rounded-full text-label-2"
              onClick={() => removeToast(toast.id)}
            >
              <X aria-hidden="true" className="size-4" strokeWidth={2.5} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
