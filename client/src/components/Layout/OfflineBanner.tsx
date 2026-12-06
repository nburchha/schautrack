import { useTranslation } from 'react-i18next';
import { useOnline } from '@/hooks/useOnline';

/** Slim status strip while offline: the data on screen is the saved copy and edits need a connection. */
export default function OfflineBanner() {
  const { t } = useTranslation('common');
  const online = useOnline();
  if (online) return null;
  return (
    <div
      role="status"
      className="sticky top-[env(safe-area-inset-top)] z-40 bg-amber-500/15 px-4 py-1.5 text-center text-xs font-medium text-amber-300 backdrop-blur"
    >
      {t('pwa.offlineBanner')}
    </div>
  );
}
