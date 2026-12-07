import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useOnline } from '@/hooks/useOnline';
import { haptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';

/**
 * The round tint + beside the tab bar: the one way to start adding food, from
 * any tab root. It opens the Add sheet over Today (`/today?add=1`). Adding needs
 * the server, so it is disabled offline instead of failing on submit.
 */
export default function AddButton({ className }: { className?: string }) {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const online = useOnline();
  return (
    <button
      type="button"
      data-testid="add-button"
      aria-label={t('nav.addFood')}
      disabled={!online}
      onClick={() => {
        haptic('tap');
        navigate({ pathname: '/today', search: '?add=1' });
      }}
      className={cn(
        'press-dim grid size-14 shrink-0 place-items-center rounded-full bg-tint text-on-tint shadow-float disabled:opacity-40 disabled:saturate-0',
        className,
      )}
    >
      <Plus aria-hidden="true" className="size-7" strokeWidth={2.5} />
    </button>
  );
}
