import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  Bot, CalendarCheck, Clock, Database, Download, Eye, Flag, Hand, HeartPulse, Languages, LifeBuoy, Ruler,
  ScrollText, ShieldCheck, Star, Target, Trash2, UserRound, Users, Utensils,
} from 'lucide-react';
import { Page } from '@/components/shell/Page';
import { ButtonRow, DestructiveRow, InsetGroupedList, ListSection, NavigationRow, ToggleRow } from '@/components/ui/List';
import Badge from '@/components/ui/Badge';
import { toggleTodosEnabled } from '@/api/todos';
import { toggleNotesEnabled } from '@/api/notes';
import { toggleBodyFatEnabled } from '@/api/weight';
import { getRegistrationInfo } from '@/api/auth';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/authStore';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { useToastStore } from '@/stores/toastStore';
import { useLogout } from '@/hooks/useLogout';
import { useVersionInfo } from '@/hooks/useVersionInfo';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import { SUPPORTED_LANGUAGES } from '@/i18n';
import { cn } from '@/lib/utils';

/**
 * A Settings switch. It flips at once and goes back if the server says no; the
 * signed-in user is re-read afterwards, so every other screen follows.
 */
function useFlag(current: boolean, save: (enabled: boolean) => Promise<unknown>, failure: string) {
  const addToast = useToastStore((s) => s.addToast);
  const [override, setOverride] = useState<boolean | null>(null);
  const checked = override ?? current;
  const set = async (next: boolean) => {
    setOverride(next);
    try {
      await save(next);
      await useAuthStore.getState().fetchUser();
    } catch {
      addToast('error', failure);
    }
    setOverride(null);
  };
  return [checked, set] as const;
}

/**
 * The Settings tab root: a grouped list that drills into everything else. It
 * also receives the OIDC server redirect (`/settings?error=…|success=…`) and
 * turns it into a toast.
 */
export default function SettingsRoot() {
  const { t } = useTranslation(['settings', 'common', 'dashboard']);
  const user = useAuthStore((s) => s.user);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const pending = useAuthStore((s) => s.pendingLinkRequests);
  const startTour = useOnboardingStore((s) => s.start);
  const addToast = useToastStore((s) => s.addToast);
  const logout = useLogout();
  const { current, outdated } = useVersionInfo();
  const install = useInstallPrompt();
  const registration = useQuery({ queryKey: ['registration-info'], queryFn: getRegistrationInfo, staleTime: 5 * 60_000 });
  const [searchParams, setSearchParams] = useSearchParams();

  const [todos, setTodos] = useFlag(!!user?.todosEnabled, toggleTodosEnabled, t('settings:todo.toggleFailed'));
  const [notes, setNotes] = useFlag(!!user?.notesEnabled, toggleNotesEnabled, t('settings:note.toggleFailed'));
  const [bodyFat, setBodyFat] = useFlag(!!user?.bodyFatEnabled, toggleBodyFatEnabled, t('settings:bodyFat.toggleFailed'));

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
  const language = user?.language ? SUPPORTED_LANGUAGES.find((l) => l.code === user.language)?.endonym : t('settings:i18n.automatic');
  const canInstall = install.state === 'prompt' || install.state === 'ios';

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
          <NavigationRow to="/settings/nutrition" icon={Utensils} iconColor="orange" title={t('settings:root.nutrition')} data-testid="settings-row-nutrition" />
          <NavigationRow to="/settings/body" icon={Target} iconColor="green" title={t('dashboard:trends.rows.goal')} data-testid="settings-row-body" />
        </ListSection>

        <ListSection>
          <ToggleRow icon={CalendarCheck} iconColor="tint" title={t('settings:todo.heading')} subtitle={todos ? t('settings:todo.description') : undefined} checked={todos} onCheckedChange={(v) => void setTodos(v)} data-testid="settings-toggle-todos" />
          {todos && <NavigationRow to="/settings/todos" icon={CalendarCheck} iconColor="tint" title={t('dashboard:todos.sectionTitle')} data-testid="settings-row-todos" />}
          <ToggleRow icon={ScrollText} iconColor="indigo" title={t('settings:note.heading')} checked={notes} onCheckedChange={(v) => void setNotes(v)} data-testid="settings-toggle-notes" />
          <ToggleRow icon={HeartPulse} iconColor="red" title={t('settings:bodyFat.heading')} subtitle={t('settings:bodyFat.description')} checked={bodyFat} onCheckedChange={(v) => void setBodyFat(v)} data-testid="settings-toggle-body-fat" />
          <NavigationRow to="/settings/favorites" icon={Star} iconColor="orange" title={t('settings:root.favorites')} data-testid="settings-row-favorites" />
        </ListSection>

        <ListSection>
          <NavigationRow
            to="/settings/linked"
            icon={Users}
            iconColor="teal"
            title={t('settings:link.heading')}
            badge={pending > 0 ? <Badge>{pending}</Badge> : undefined}
            data-testid="settings-row-linked"
          />
        </ListSection>

        <ListSection>
          <NavigationRow to="/settings/language" icon={Languages} iconColor="tint" title={t('settings:i18n.language')} value={language} data-testid="settings-row-language" />
          <NavigationRow to="/settings/units" icon={Ruler} iconColor="orange" title={t('settings:root.units')} value={user?.weightUnit} data-testid="settings-row-units" />
          <NavigationRow to="/settings/timezone" icon={Clock} iconColor="indigo" title={t('settings:preferences.timezone.label')} value={user?.timezone} data-testid="settings-row-timezone" />
          <NavigationRow to="/settings/display" icon={Eye} iconColor="gray" title={t('settings:root.display')} data-testid="settings-row-display" />
        </ListSection>

        <ListSection>
          <NavigationRow to="/settings/ai" icon={Bot} iconColor="purple" title={t('settings:ai.heading')} data-testid="settings-row-ai" />
        </ListSection>

        <ListSection>
          <NavigationRow to="/settings/data" icon={Database} iconColor="gray" title={t('settings:data.heading')} data-testid="settings-row-data" />
        </ListSection>

        <ListSection>
          {canInstall && (
            <ButtonRow
              icon={Download}
              iconColor="tint"
              title={t('common:pwa.installTitle')}
              subtitle={install.state === 'ios' ? t('common:pwa.installIos') : undefined}
              onClick={() => (install.state === 'prompt' ? void install.install() : undefined)}
              data-testid="settings-row-install"
            />
          )}
          <ButtonRow icon={Flag} iconColor="tint" title={t('settings:onboarding.button')} onClick={startTour} data-testid="replay-tour" />
          <NavigationRow to="/settings/report" icon={LifeBuoy} iconColor="orange" title={t('settings:reportIssue.title')} data-testid="settings-row-report" />
          {registration.data?.legalEnabled && (
            <NavigationRow to="/settings/legal" icon={Hand} iconColor="gray" title={t('settings:root.legal')} data-testid="settings-row-legal" />
          )}
        </ListSection>

        {isAdmin && (
          <ListSection>
            <NavigationRow to="/settings/admin" icon={ShieldCheck} iconColor="red" title={t('common:nav.admin')} data-testid="settings-row-admin" />
          </ListSection>
        )}

        <ListSection>
          <DestructiveRow title={t('settings:root.signOut')} onClick={() => void logout()} data-testid="sign-out" />
        </ListSection>
        <ListSection>
          <NavigationRow to="/settings/delete-account" icon={Trash2} iconColor="red" title={t('settings:root.deleteAccount')} data-testid="settings-row-delete" />
        </ListSection>
      </InsetGroupedList>

      <p className="mt-8 flex flex-col items-center gap-1 text-footnote text-label-2">
        <span>{t('common:footer.tagline')}</span>
        {version && <span className={cn(outdated ? 'text-red' : 'text-label-3')}>{version}</span>}
      </p>
    </Page>
  );
}
