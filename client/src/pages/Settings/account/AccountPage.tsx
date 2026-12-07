import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Fingerprint, KeyRound, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { getAuthInfo } from '@/api/passkeys';
import { InsetGroupedList, ListSection, NavigationRow, ValueRow } from '@/components/ui/List';
import { useAuthStore } from '@/stores/authStore';

/**
 * Account & security: the rows for what identifies you and how you sign in.
 * Password-based accounts get email, password, two-factor and passkeys; an
 * account that signs in through SSO has none of those to manage, only the link.
 */
export default function AccountPage() {
  const { t } = useTranslation('settings');
  const user = useAuthStore((s) => s.user);
  const info = useQuery({ queryKey: ['auth-info'], queryFn: getAuthInfo, staleTime: 60_000 });
  const local = user?.authMethod !== 'oidc';
  const oidc = info.data?.oidc;

  return (
    <InsetGroupedList data-testid="account-page">
      <ListSection>
        <ValueRow icon={UserRound} iconColor="gray" title={user?.email ?? ''} subtitle={t('root.accountSecurity')} data-testid="account-identity" />
      </ListSection>

      {local && (
        <ListSection>
          <NavigationRow to="/settings/account/email" icon={Mail} iconColor="tint" title={t('account.rows.email')} value={user?.email} data-testid="account-row-email" />
          <NavigationRow to="/settings/account/password" icon={KeyRound} iconColor="orange" title={t('account.rows.password')} data-testid="account-row-password" />
          <NavigationRow
            to="/settings/account/two-factor"
            icon={ShieldCheck}
            iconColor="green"
            title={t('account.rows.twoFactor')}
            value={user?.totpEnabled ? t('account.on') : t('account.off')}
            data-testid="account-row-two-factor"
          />
          {info.data?.passkeysEnabled && (
            <NavigationRow
              to="/settings/account/passkeys"
              icon={Fingerprint}
              iconColor="indigo"
              title={t('account.rows.passkeys')}
              value={user?.passkeyCount ? String(user.passkeyCount) : undefined}
              data-testid="account-row-passkeys"
            />
          )}
        </ListSection>
      )}

      {oidc && (
        <ListSection>
          <NavigationRow
            to="/settings/account/sso"
            icon={ShieldCheck}
            iconColor="purple"
            title={t('oidc.heading')}
            value={oidc.label}
            data-testid="account-row-sso"
          />
        </ListSection>
      )}
    </InsetGroupedList>
  );
}
