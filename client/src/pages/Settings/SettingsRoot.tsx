import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Hand, ScrollText, ShieldCheck, SlidersHorizontal, UserRound } from 'lucide-react';
import { Page } from '@/components/shell/Page';
import { ButtonRow, DestructiveRow, InsetGroupedList, ListSection, NavigationRow } from '@/components/ui/List';
import { useAuthStore } from '@/stores/authStore';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { useToastStore } from '@/stores/toastStore';
import { useLogout } from '@/hooks/useLogout';
import { useVersionInfo } from '@/hooks/useVersionInfo';
import { cn } from '@/lib/utils';

/**
 * The Settings tab root: a grouped list that drills into everything else.
 * It also receives the OIDC server redirect (`/settings?error=…|success=…`)
 * and turns it into a toast.
 */
export default function SettingsRoot() {
  const { t } = useTranslation(['settings', 'common']);
  const user = useAuthStore((s) => s.user);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const pending = useAuthStore((s) => s.pendingLinkRequests);
  const startTour = useOnboardingStore((s) => s.start);
  const addToast = useToastStore((s) => s.addToast);
  const logout = useLogout();
  const { current, outdated } = useVersionInfo();
  const [searchParams, setSearchParams] = useSearchParams();

  // The OIDC link flow redirects back here with ?error=/?success=; surface them
  // as toasts then strip the params so a refresh doesn't replay them.
  useEffect(() => {
    const errorCode = searchParams.get('error');
    const successCode = searchParams.get('success');
    if (!errorCode && !successCode) return;
    if (errorCode) addToast('error', t('settings:oidc.errors.' + errorCode, { defaultValue: t('settings:oidc.genericError') }));
    if (successCode) {
      const msg = t('settings:oidc.success.' + successCode, { defaultValue: '' });
      if (msg) addToast('success', msg);
    }
    const next = new URLSearchParams(searchParams);
    next.delete('error');
    next.delete('success');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, addToast, t]);

  const version = current ? (current.startsWith('staging') || current === 'dev' ? current : `v${current}`) : null;

  return (
    <Page largeTitle={t('common:nav.settings')} data-testid="settings-root">
      <InsetGroupedList>
        <ListSection>
          <NavigationRow
            to="/settings/account"
            icon={UserRound}
            iconColor="gray"
            title={user?.email ?? t('common:nav.account')}
            subtitle={t('settings:root.accountSecurity')}
            data-testid="settings-row-account"
          />
        </ListSection>

        <ListSection>
          <NavigationRow
            to="/settings/tracking"
            icon={SlidersHorizontal}
            iconColor="tint"
            title={t('settings:root.tracking')}
            badge={pending > 0 ? <span className="sr-only">{t('common:nav.pendingLinkRequests', { n: pending })}</span> : undefined}
            data-testid="settings-row-tracking"
          />
          {isAdmin && (
            <NavigationRow to="/settings/admin" icon={ShieldCheck} iconColor="red" title={t('common:nav.admin')} data-testid="settings-row-admin" />
          )}
        </ListSection>

        <ListSection header={t('settings:root.legal')}>
          <NavigationRow to="/imprint" icon={ScrollText} iconColor="gray" title={t('common:footer.imprint')} data-testid="settings-row-imprint" />
          <NavigationRow to="/privacy" icon={Hand} iconColor="gray" title={t('common:footer.privacy')} data-testid="settings-row-privacy" />
          <NavigationRow to="/terms" icon={ScrollText} iconColor="gray" title={t('common:footer.terms')} data-testid="settings-row-terms" />
        </ListSection>

        <ListSection>
          <ButtonRow title={t('settings:onboarding.button')} onClick={startTour} data-testid="replay-tour" />
        </ListSection>

        <ListSection>
          <DestructiveRow title={t('settings:root.signOut')} onClick={() => void logout()} data-testid="sign-out" />
        </ListSection>
      </InsetGroupedList>

      <p className="mt-8 flex flex-col items-center gap-1 text-footnote text-label-2">
        <span>{t('common:footer.tagline')}</span>
        {version && <span className={cn(outdated ? 'text-red' : 'text-label-3')}>{version}</span>}
      </p>
    </Page>
  );
}
