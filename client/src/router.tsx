import type { ReactNode } from 'react';
import { Routes, Route, Navigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { lazyRoute } from '@/lib/lazyRoute';
import { useAuthStore } from '@/stores/authStore';
import AppShell from '@/components/shell/AppShell';
import GuestShell from '@/components/shell/GuestShell';
import LegacyRedirect from '@/components/shell/LegacyRedirect';
import { LEGACY_REDIRECTS } from '@/components/shell/legacyRoutes';
import { Page } from '@/components/shell/Page';
import Landing from '@/pages/Landing/Landing';
import Login from '@/pages/Login/Login';
import Register from '@/pages/Register/Register';
import ForgotPassword from '@/pages/ForgotPassword/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword/ResetPassword';
import VerifyEmail from '@/pages/VerifyEmail/VerifyEmail';

// Every screen below the shell is code-split into its own chunk so the initial
// (unauthenticated) load does not ship the app. The second argument names the
// paths that should warm the chunk (tab idle prefetch, PushLink pointerdown).
const Today = lazyRoute(() => import('@/pages/Today/Today'), /^\/today$/);
const EntryDetail = lazyRoute(() => import('@/pages/Entry/EntryDetail'), /^\/today\/entries\/\d+$/);
const AddComponentPage = lazyRoute(() => import('@/pages/Entry/AddComponentPage'), /^\/today\/entries\/\d+\/add$/);
const PersonDay = lazyRoute(() => import('@/pages/Settings/linked/PersonDay'), /^\/settings\/linked\//);
const PersonEntry = lazyRoute(() => import('@/pages/Settings/linked/PersonDay').then((m) => ({ default: m.PersonEntry })), /^\/settings\/linked\/\d+\/entries\//);
const TodosManagePage = lazyRoute(() => import('@/pages/Today/TodosManagePage'), /^\/today\/todos$/);
const NotePage = lazyRoute(() => import('@/pages/Today/NotePage'), /^\/today\/note$/);
const Trends = lazyRoute(() => import('@/pages/Trends/Trends'), /^\/trends$/);
const WeightGoalPage = lazyRoute(() => import('@/pages/Trends/goal/WeightGoalPage'), /^\/trends\/goal$/);
const CalendarPage = lazyRoute(() => import('@/pages/Trends/CalendarPage'), /^\/trends\/calendar$/);
const SettingsRoot = lazyRoute(() => import('@/pages/Settings/SettingsRoot'), /^\/settings$/);
const AccountPage = lazyRoute(() => import('@/pages/Settings/account/AccountPage'), /^\/settings\/account$/);
const EmailPage = lazyRoute(() => import('@/pages/Settings/account/AccountSections').then((m) => ({ default: m.EmailPage })), /^\/settings\/account\/email$/);
const PasswordPage = lazyRoute(() => import('@/pages/Settings/account/AccountSections').then((m) => ({ default: m.PasswordPage })), /^\/settings\/account\/password$/);
const TwoFactorPage = lazyRoute(() => import('@/pages/Settings/account/AccountSections').then((m) => ({ default: m.TwoFactorPage })), /^\/settings\/account\/two-factor$/);
const PasskeysPage = lazyRoute(() => import('@/pages/Settings/account/AccountSections').then((m) => ({ default: m.PasskeysPage })), /^\/settings\/account\/passkeys$/);
const SsoPage = lazyRoute(() => import('@/pages/Settings/account/AccountSections').then((m) => ({ default: m.SsoPage })), /^\/settings\/account\/sso$/);
const NutritionPage = lazyRoute(() => import('@/pages/Settings/NutritionPage'), /^\/settings\/nutrition$/);
const FavoritesPage = lazyRoute(() => import('@/pages/Settings/favorites/FavoritesPage'), /^\/settings\/favorites$/);
const FavoriteEditPage = lazyRoute(() => import('@/pages/Settings/favorites/FavoriteEditPage'), /^\/settings\/favorites\/(\d+|new)$/);
const LinkedAccounts = lazyRoute(() => import('@/pages/Settings/linked/LinkedAccounts'), /^\/settings\/linked$/);
const PersonSharing = lazyRoute(() => import('@/pages/Settings/linked/PersonSharing'), /^\/settings\/linked\/\d+\/sharing$/);
const LanguagePage = lazyRoute(() => import('@/pages/Settings/prefs/LanguagePage'), /^\/settings\/language$/);
const UnitsPage = lazyRoute(() => import('@/pages/Settings/prefs/UnitsPage'), /^\/settings\/units$/);
const TimeZonePage = lazyRoute(() => import('@/pages/Settings/prefs/TimeZonePage'), /^\/settings\/timezone$/);
const DisplayPage = lazyRoute(() => import('@/pages/Settings/prefs/DisplayPage'), /^\/settings\/display$/);
const AIPage = lazyRoute(() => import('@/pages/Settings/AIPage'), /^\/settings\/ai$/);
const DataPage = lazyRoute(() => import('@/pages/Settings/DataPage'), /^\/settings\/data$/);
const ApiTokensPage = lazyRoute(() => import('@/pages/Settings/ApiTokensPage'), /^\/settings\/api-tokens$/);
const LegalPage = lazyRoute(() => import('@/pages/Settings/LegalPage'), /^\/settings\/legal$/);
const ReportPage = lazyRoute(() => import('@/pages/Settings/ReportPage'), /^\/settings\/report$/);
const Admin = lazyRoute(() => import('@/pages/Admin/Admin'), /^\/settings\/admin/);
const Privacy = lazyRoute(() => import('@/pages/Legal/Privacy'));
const Terms = lazyRoute(() => import('@/pages/Legal/Terms'));
const Imprint = lazyRoute(() => import('@/pages/Legal/Imprint'));
const DeleteAccount = lazyRoute(() => import('@/pages/Delete/DeleteAccount'), /^\/settings\/delete-account/);
const VerifyEmailChange = lazyRoute(() => import('@/pages/VerifyEmailChange/VerifyEmailChange'), /^\/settings\/email\/verify/);

/** Signed-in only; the shell (sidebar, tab bar, layer root) wraps everything inside. */
function ProtectedShell() {
  const { user, isLoading } = useAuthStore();
  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <AppShell />;
}

function GuestRoute({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuthStore();
  if (isLoading) return null;
  if (user) return <Navigate to="/today" replace />;
  return <>{children}</>;
}

/** A page pushed from Settings: the frame, a back button, and the existing screen inside. */
function SettingsPush({ title, backTo = '/settings', children }: { title: string; backTo?: string; children: ReactNode }) {
  return <Page title={title} backTo={backTo}>{children}</Page>;
}

function TodosLayer() {
  const { t } = useTranslation('dashboard');
  return <Page title={t('todos.sectionTitle')} backTo="/today"><TodosManagePage /></Page>;
}
function NoteLayer() {
  const { t } = useTranslation('dashboard');
  const { user } = useAuthStore();
  return <Page title={t('notes.sectionTitle')} backTo="/today">{user && <NotePage userId={user.id} />}</Page>;
}

function WeightGoalLayer() {
  const { t } = useTranslation('dashboard');
  return <Page title={t('trends.rows.goal')} backTo="/trends"><WeightGoalPage /></Page>;
}
function CalendarLayer() {
  const { t } = useTranslation('dashboard');
  return <Page title={t('trends.rows.calendar')} backTo="/trends"><CalendarPage /></Page>;
}

/** A page pushed from Settings or one of its pages, titled from the common/settings namespaces. */
function SettingsLayer({ ns = 'settings', titleKey, backTo = '/settings', children }: { ns?: 'settings' | 'common' | 'dashboard'; titleKey: string; backTo?: string; children: ReactNode }) {
  const { t } = useTranslation(ns);
  return <SettingsPush title={t(titleKey)} backTo={backTo}>{children}</SettingsPush>;
}
function AccountLayer() {
  return <SettingsLayer ns="common" titleKey="nav.account"><AccountPage /></SettingsLayer>;
}
function AccountSub({ titleKey, children }: { titleKey: string; children: ReactNode }) {
  return <SettingsLayer titleKey={titleKey} backTo="/settings/account">{children}</SettingsLayer>;
}
function LinkedLayer() {
  return <SettingsLayer titleKey="link.heading"><LinkedAccounts /></SettingsLayer>;
}
function BodyLayer() {
  return <SettingsLayer ns="dashboard" titleKey="trends.rows.goal"><WeightGoalPage /></SettingsLayer>;
}
function SettingsTodosLayer() {
  return <SettingsLayer ns="dashboard" titleKey="todos.sectionTitle"><TodosManagePage /></SettingsLayer>;
}
function AdminLayer() {
  return <SettingsLayer ns="common" titleKey="nav.admin"><Admin /></SettingsLayer>;
}
function DeleteLayer() {
  return <SettingsLayer titleKey="root.deleteAccount"><DeleteAccount /></SettingsLayer>;
}
function VerifyEmailChangeLayer() {
  const { t } = useTranslation('common');
  return <SettingsPush title={t('nav.account')}><VerifyEmailChange /></SettingsPush>;
}

export default function AppRouter() {
  return (
    <Routes>
      <Route element={<GuestShell />}>
        <Route path="/" element={<GuestRoute><Landing /></GuestRoute>} />
        <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
        <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
        <Route path="/forgot-password" element={<GuestRoute><ForgotPassword /></GuestRoute>} />
        <Route path="/reset-password" element={<GuestRoute><ResetPassword /></GuestRoute>} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/imprint" element={<Imprint />} />
      </Route>

      <Route element={<ProtectedShell />}>
        <Route path="/today" element={<Today />}>
          <Route path="entries/:id" element={<EntryDetail />}>
            <Route path="add" element={<AddComponentPage />} />
          </Route>
          <Route path="todos" element={<TodosLayer />} />
          <Route path="note" element={<NoteLayer />} />
        </Route>
        <Route path="/trends" element={<Trends />}>
          <Route path="goal" element={<WeightGoalLayer />} />
          <Route path="calendar" element={<CalendarLayer />} />
        </Route>
        <Route path="/settings" element={<SettingsRoot />}>
          <Route path="account" element={<AccountLayer />}>
            <Route path="email" element={<AccountSub titleKey="account.rows.email"><EmailPage /></AccountSub>} />
            <Route path="password" element={<AccountSub titleKey="account.rows.password"><PasswordPage /></AccountSub>} />
            <Route path="two-factor" element={<AccountSub titleKey="account.rows.twoFactor"><TwoFactorPage /></AccountSub>} />
            <Route path="passkeys" element={<AccountSub titleKey="account.rows.passkeys"><PasskeysPage /></AccountSub>} />
            <Route path="sso" element={<AccountSub titleKey="oidc.heading"><SsoPage /></AccountSub>} />
          </Route>
          <Route path="nutrition" element={<SettingsLayer titleKey="root.nutrition"><NutritionPage /></SettingsLayer>} />
          <Route path="body" element={<BodyLayer />} />
          <Route path="favorites" element={<FavoritesPage />}>
            <Route path=":id" element={<FavoriteEditPage />} />
          </Route>
          <Route path="todos" element={<SettingsTodosLayer />} />
          <Route path="linked" element={<LinkedLayer />}>
            <Route path=":linkId" element={<PersonDay />}>
              <Route path="sharing" element={<PersonSharing />} />
              <Route path="entries/:id" element={<PersonEntry />} />
            </Route>
          </Route>
          <Route path="language" element={<SettingsLayer titleKey="i18n.language"><LanguagePage /></SettingsLayer>} />
          <Route path="units" element={<SettingsLayer titleKey="root.units"><UnitsPage /></SettingsLayer>} />
          <Route path="timezone" element={<SettingsLayer titleKey="preferences.timezone.label"><TimeZonePage /></SettingsLayer>} />
          <Route path="display" element={<SettingsLayer titleKey="root.display"><DisplayPage /></SettingsLayer>} />
          <Route path="ai" element={<SettingsLayer titleKey="ai.heading"><AIPage /></SettingsLayer>} />
          <Route path="data" element={<SettingsLayer titleKey="data.heading"><DataPage /></SettingsLayer>} />
          <Route path="api-tokens" element={<SettingsLayer titleKey="apiTokens.heading" backTo="/settings/data"><ApiTokensPage /></SettingsLayer>} />
          <Route path="legal" element={<SettingsLayer titleKey="root.legal"><LegalPage /></SettingsLayer>} />
          <Route path="report" element={<SettingsLayer titleKey="reportIssue.title"><ReportPage /></SettingsLayer>} />
          <Route path="tracking" element={<Navigate to="/settings" replace />} />
          <Route path="admin" element={<AdminLayer />} />
          <Route path="delete-account" element={<DeleteLayer />} />
          <Route path="email/verify" element={<VerifyEmailChangeLayer />} />
        </Route>
      </Route>

      {/* Paths from before the rework keep working (bookmarks, the installed
          app's shortcuts, emails, the OIDC server's redirects). */}
      {LEGACY_REDIRECTS.map(([from, to]) => (
        <Route key={from} path={from} element={<LegacyRedirect to={to} />} />
      ))}
    </Routes>
  );
}
