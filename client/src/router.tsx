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
const Settings = lazyRoute(() => import('@/pages/Settings/Settings'), /^\/settings\/tracking/);
const Account = lazyRoute(() => import('@/pages/Account/Account'), /^\/settings\/account/);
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
function SettingsPush({ title, children }: { title: string; children: ReactNode }) {
  return <Page title={title} backTo="/settings">{children}</Page>;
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

function AccountLayer() {
  const { t } = useTranslation('common');
  return <SettingsPush title={t('nav.account')}><Account /></SettingsPush>;
}
function TrackingLayer() {
  const { t } = useTranslation('settings');
  return <SettingsPush title={t('root.tracking')}><Settings /></SettingsPush>;
}
function AdminLayer() {
  const { t } = useTranslation('common');
  return <SettingsPush title={t('nav.admin')}><Admin /></SettingsPush>;
}
function DeleteLayer() {
  const { t } = useTranslation('common');
  return <SettingsPush title={t('nav.account')}><DeleteAccount /></SettingsPush>;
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
          <Route path="linked/:linkId" element={<PersonDay />}>
            <Route path="entries/:id" element={<PersonEntry />} />
          </Route>
          <Route path="account" element={<AccountLayer />} />
          <Route path="tracking" element={<TrackingLayer />} />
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
