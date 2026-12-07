import { useTranslation } from 'react-i18next';
import WithSettings from '../WithSettings';
import EmailSettings from '../EmailSettings';
import PasswordSettings from '../PasswordSettings';
import TwoFactorSettings from '../TwoFactorSettings';
import PasskeySettings from '../PasskeySettings';
import OIDCSettings from '../OIDCSettings';

/** The credential forms, one per pushed page: each is the existing section with the settings payload handed in. */
export function EmailPage() {
  return <WithSettings>{(data) => <EmailSettings currentEmail={data.user.email} />}</WithSettings>;
}

export function PasswordPage() {
  return <PasswordSettings />;
}

export function TwoFactorPage() {
  return <WithSettings>{(data, refresh) => <TwoFactorSettings totpEnabled={data.user.totpEnabled} onUpdate={refresh} />}</WithSettings>;
}

export function PasskeysPage() {
  return <WithSettings>{(_data, refresh) => <PasskeySettings onUpdate={refresh} />}</WithSettings>;
}

export function SsoPage() {
  const { t } = useTranslation('settings');
  return (
    <WithSettings>
      {(data, refresh) => (
        <div className="flex flex-col gap-3" aria-label={t('oidc.heading')}>
          <OIDCSettings linked={data.user.oidcLinked || false} onUpdate={refresh} />
        </div>
      )}
    </WithSettings>
  );
}
