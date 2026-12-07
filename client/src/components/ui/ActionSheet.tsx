import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { haptic } from '@/lib/haptics';
import { useIsDesktop } from '@/hooks/useIsDesktop';
import { AlertDialog, type AlertAction } from './AlertDialog';

/**
 * The iOS action sheet: a group of actions anchored to the bottom edge with a
 * separate Cancel below. At desktop width it falls back to an alert, as iPadOS
 * does without an anchor.
 */
export function ActionSheet({ open, onOpenChange, title, message, actions, ...rest }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  message?: ReactNode;
  /** Cancel is added for you. */
  actions: AlertAction[];
  'data-testid'?: string;
}) {
  const { t } = useTranslation('common');
  const isDesktop = useIsDesktop();

  if (isDesktop) {
    return (
      <AlertDialog
        open={open}
        onOpenChange={onOpenChange}
        title={title ?? t('actions.chooseAction')}
        message={message}
        actions={[...actions, { label: t('actions.cancel'), style: 'cancel', testId: 'action-sheet-cancel' }]}
        {...rest}
      />
    );
  }

  const run = async (a: AlertAction) => {
    haptic(a.style === 'destructive' ? 'warning' : 'tap');
    onOpenChange(false);
    await a.onClick?.();
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[260] bg-scrim data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <Dialog.Content
          data-testid="action-sheet"
          aria-describedby={undefined}
          {...rest}
          className="fixed inset-x-2 bottom-[calc(8px+env(safe-area-inset-bottom))] z-[260] flex flex-col gap-2 outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-8 data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom-8 data-[state=closed]:fade-out-0"
        >
          <div className="overflow-hidden rounded-[14px] bg-elevated text-center">
            {(title || message) && (
              <div className="border-b-[0.5px] border-separator px-4 py-3">
                <Dialog.Title className={cn('text-footnote font-semibold text-label-2', !title && 'sr-only')}>
                  {title ?? t('actions.chooseAction')}
                </Dialog.Title>
                {message && <p className="mt-0.5 text-footnote text-label-2">{message}</p>}
              </div>
            )}
            {!title && !message && <Dialog.Title className="sr-only">{t('actions.chooseAction')}</Dialog.Title>}
            {actions.map((a, i) => (
              <button
                key={a.label}
                type="button"
                data-testid={a.testId}
                onClick={() => void run(a)}
                className={cn(
                  'row-press block min-h-[57px] w-full px-4 text-title3 font-normal',
                  a.style === 'destructive' ? 'text-red' : 'text-tint',
                  i > 0 && 'border-t-[0.5px] border-separator',
                )}
              >
                {a.label}
              </button>
            ))}
          </div>
          <Dialog.Close asChild>
            <button
              type="button"
              data-testid="action-sheet-cancel"
              className="row-press min-h-[57px] w-full rounded-[14px] bg-elevated px-4 text-title3 font-semibold text-tint"
            >
              {t('actions.cancel')}
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default ActionSheet;
