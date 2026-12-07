import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { getAuthInfo, type AuthInfo } from '@/api/passkeys';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import { AlertDialog } from '@/components/ui/AlertDialog';

interface Props {
  linked: boolean;
  onUpdate: () => void;
}

export default function OIDCSettings({ linked, onUpdate }: Props) {
  const { t } = useTranslation(['settings', 'common']);
  const [authInfo, setAuthInfo] = useState<AuthInfo | null>(null);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const addToast = useToastStore((s) => s.addToast);
  const fetchUser = useAuthStore((s) => s.fetchUser);

  useEffect(() => {
    getAuthInfo().then(setAuthInfo).catch(() => {});
  }, []);

  if (!authInfo?.oidc) return null;
  const oidc = authInfo.oidc;

  const handleLink = () => {
    // Return to Account & security. Without an explicit next the server falls
    // back to "/settings" (internal/handler/oidc.go); either way the
    // ?error=/?success= toast is raised by the Settings root. safeNextPath
    // accepts relative in-app paths.
    window.location.href = '/auth/oidc/login?next=%2Fsettings%2Faccount';
  };

  const handleUnlink = async () => {
    try {
      const settingsData = await api<{ oidcAccounts?: { id: number; provider: string }[] }>('/api/settings');
      const account = settingsData.oidcAccounts?.[0];
      if (!account) {
        addToast('error', t('oidc.accountNotFound'));
        return;
      }
      await api('/settings/oidc/unlink', {
        method: 'POST',
        body: JSON.stringify({ id: account.id }),
      });
      addToast('success', t('oidc.unlinked', { label: oidc.label }));
      fetchUser();
      onUpdate();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('oidc.unlinkFailed'));
    }
  };

  return (
    <div className="surface overflow-hidden">
      <div className="px-4 pt-4 pb-1">
        <h3 className="text-[13px] font-bold tracking-wide text-label-2">{t('oidc.heading')}</h3>
      </div>
      <div className="p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between py-1.5">
          <span className="flex items-center gap-2 text-sm text-foreground">
            {oidc.logo && (
              <img src={oidc.logo} alt="" className="w-5 h-5"
                onError={(e) => { (e.currentTarget).style.display = 'none'; }} />
            )}
            {oidc.label}
          </span>
          {linked ? (
            <button
              className="text-xs text-destructive hover:text-destructive/80 cursor-pointer bg-transparent border-0 p-1 transition-colors"
              onClick={() => setConfirmUnlink(true)}
            >
              {t('oidc.unlink')}
            </button>
          ) : (
            <button
              className="text-xs text-primary hover:text-primary/80 cursor-pointer bg-transparent border-0 p-1 transition-colors"
              onClick={handleLink}
            >
              {t('oidc.link')}
            </button>
          )}
        </div>
      </div>
      <AlertDialog
        open={confirmUnlink}
        onOpenChange={setConfirmUnlink}
        title={t('oidc.unlinkConfirm', { label: oidc.label })}
        actions={[
          { label: t('common:actions.cancel', { defaultValue: 'Cancel' }), style: 'cancel' },
          { label: t('oidc.unlink'), style: 'destructive', testId: 'oidc-unlink-confirm', onClick: handleUnlink },
        ]}
      />
    </div>
  );
}
