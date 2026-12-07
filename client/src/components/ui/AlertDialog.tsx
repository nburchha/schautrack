import { useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { haptic } from '@/lib/haptics';

export interface AlertAction {
  label: string;
  /** Runs when tapped; the dialog closes afterwards (also after an async handler resolves). */
  onClick?: () => void | Promise<unknown>;
  /** `cancel` is bold, `destructive` red, `default` tint. */
  style?: 'default' | 'cancel' | 'destructive';
  testId?: string;
}

/**
 * The iOS alert: a 270pt card centered on a dimmed screen, a title, an optional
 * message, and one to three actions divided by hairlines (side by side for two).
 * It replaces window.confirm(): same intent, but it can be themed, announced as
 * an alertdialog and driven by Playwright.
 */
export function AlertDialog({ open, onOpenChange, title, message, actions, children, ...rest }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  message?: ReactNode;
  actions: AlertAction[];
  /** Extra content between the message and the buttons (a field, a spinner). */
  children?: ReactNode;
  'data-testid'?: string;
}) {
  const [busy, setBusy] = useState(false);
  const sideBySide = actions.length === 2;

  const run = async (a: AlertAction) => {
    haptic(a.style === 'destructive' ? 'warning' : 'tap');
    setBusy(true);
    // Dismiss first, as an iOS alert does: the action can raise its own layer
    // (step-up asks for a password), and that must not stack under this scrim.
    onOpenChange(false);
    try {
      await a.onClick?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[260] bg-scrim data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <Dialog.Content
          role="alertdialog"
          // Radix wires the Description in itself; passing undefined is how an
          // alert without a message opts out of its missing-description warning.
          aria-describedby={undefined}
          data-testid="alert-dialog"
          {...rest}
          className={cn(
            'fixed left-1/2 top-1/2 z-[260] w-[270px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[14px] bg-elevated text-center outline-none',
            'shadow-modal data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
          )}
        >
          <div className="px-4 pb-4 pt-5">
            <Dialog.Title className="text-headline text-label">{title}</Dialog.Title>
            {message && <Dialog.Description className="mt-1 text-footnote text-label">{message}</Dialog.Description>}
            {children}
          </div>
          <div className={cn('flex border-t-[0.5px] border-separator', sideBySide ? 'flex-row' : 'flex-col')}>
            {actions.map((a, i) => (
              <button
                key={a.label}
                type="button"
                disabled={busy}
                data-testid={a.testId}
                onClick={() => void run(a)}
                className={cn(
                  'row-press min-h-11 flex-1 px-3 text-body disabled:opacity-40',
                  a.style === 'destructive' ? 'text-red' : 'text-tint',
                  a.style === 'cancel' && 'font-semibold',
                  i > 0 && (sideBySide ? 'border-l-[0.5px] border-separator' : 'border-t-[0.5px] border-separator'),
                )}
              >
                {a.label}
              </button>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The common case: a cancel button and one confirming action. */
export function ConfirmDialog({ open, onOpenChange, title, message, confirmLabel, cancelLabel, destructive, onConfirm, children, ...rest }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  message?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<unknown>;
  children?: ReactNode;
  'data-testid'?: string;
}) {
  const { t } = useTranslation('common');
  return (
    <AlertDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      message={message}
      actions={[
        { label: cancelLabel ?? t('actions.cancel'), style: 'cancel', testId: 'alert-cancel' },
        { label: confirmLabel, style: destructive ? 'destructive' : 'default', onClick: onConfirm, testId: 'alert-confirm' },
      ]}
      {...rest}
    >
      {children}
    </AlertDialog>
  );
}

export default AlertDialog;
