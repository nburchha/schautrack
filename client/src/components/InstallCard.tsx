import { useTranslation } from 'react-i18next';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

/** "Install the app" nudge. Renders nothing once installed, dismissed, or on browsers that cannot install. */
export default function InstallCard() {
  const { t } = useTranslation('common');
  const { state, install, dismiss } = useInstallPrompt();
  if (state !== 'prompt' && state !== 'ios') return null;

  return (
    <Card>
      <h3 className="mb-1 text-sm font-semibold">{t('pwa.installTitle')}</h3>
      <p className="mb-3 text-xs text-muted-foreground">
        {state === 'ios' ? t('pwa.installIos') : t('pwa.installDescription')}
      </p>
      <div className="flex gap-2">
        {state === 'prompt' && (
          <Button className="flex-1" onClick={() => void install()}>
            {t('pwa.installButton')}
          </Button>
        )}
        <Button variant="ghost" size="sm" className="flex-1 border border-border" onClick={dismiss}>
          {t('pwa.dismiss')}
        </Button>
      </div>
    </Card>
  );
}
