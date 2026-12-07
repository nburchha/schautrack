import { WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useOnline } from '@/hooks/useOnline';

/** A glass capsule at the top while offline: what is on screen is the saved copy and edits need a connection. */
export default function OfflineBanner() {
  const { t } = useTranslation('common');
  const online = useOnline();
  if (online) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+6px)] z-[60] flex justify-center px-4">
      <div role="status" className="material-chrome flex items-center gap-2 rounded-full px-3.5 py-1.5 text-footnote font-medium text-label">
        <WifiOff aria-hidden="true" className="size-4 text-orange" strokeWidth={2.25} />
        {t('pwa.offlineBanner')}
      </div>
    </div>
  );
}
