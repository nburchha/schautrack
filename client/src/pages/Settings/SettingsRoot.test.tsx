import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StackRootContext } from '@/components/shell/StackRootContext';
import { useAuthStore } from '@/stores/authStore';
import type { User } from '@/types';
import SettingsRoot from './SettingsRoot';

const install = vi.hoisted(() => ({ state: 'unavailable' as string }));
const registration = vi.hoisted(() => ({ legalEnabled: false }));

vi.mock('@/hooks/useInstallPrompt', () => ({
  useInstallPrompt: () => ({ state: install.state, install: vi.fn(), dismiss: vi.fn() }),
}));
vi.mock('@/hooks/useVersionInfo', () => ({ useVersionInfo: () => ({ current: '2.0.0', outdated: false }) }));
vi.mock('@/hooks/useLogout', () => ({ useLogout: () => vi.fn() }));
vi.mock('@/api/auth', () => ({ getRegistrationInfo: () => Promise.resolve({ registrationEnabled: true, legalEnabled: registration.legalEnabled }) }));
vi.mock('@/api/todos', () => ({ toggleTodosEnabled: vi.fn() }));
vi.mock('@/api/notes', () => ({ toggleNotesEnabled: vi.fn() }));
vi.mock('@/api/weight', () => ({ toggleBodyFatEnabled: vi.fn() }));

const user = {
  id: 1, email: 'me@example.com', timezone: 'Europe/Berlin', weightUnit: 'kg', language: null,
  todosEnabled: false, notesEnabled: false, bodyFatEnabled: false, macrosEnabled: {}, macroGoals: {},
} as unknown as User;

function Shell({ children }: { children: React.ReactNode }) {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  return (
    <>
      <StackRootContext.Provider value={root}>{children}</StackRootContext.Provider>
      <div id="stack-root" ref={setRoot} />
    </>
  );
}

function renderRoot() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/settings']}>
        <Shell><SettingsRoot /></Shell>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  install.state = 'unavailable';
  registration.legalEnabled = false;
  useAuthStore.setState({ user, isAdmin: false, pendingLinkRequests: 0 } as never);
});

describe('SettingsRoot', () => {
  it('links to every top-level page', () => {
    renderRoot();
    for (const id of ['account', 'nutrition', 'body', 'favorites', 'linked', 'language', 'units', 'timezone', 'display', 'ai', 'data', 'report', 'delete']) {
      expect(screen.getByTestId(`settings-row-${id}`)).toHaveAttribute('href', expect.stringMatching(/^\/settings\//));
    }
    expect(screen.getByTestId('settings-row-account')).toHaveTextContent('me@example.com');
    expect(screen.getByTestId('sign-out')).toBeInTheDocument();
  });

  it('hides Admin from a regular account', () => {
    renderRoot();
    expect(screen.queryByTestId('settings-row-admin')).toBeNull();
  });

  it('shows the Admin row when the account is an admin', () => {
    useAuthStore.setState({ isAdmin: true } as never);
    renderRoot();
    expect(screen.getByTestId('settings-row-admin')).toHaveAttribute('href', '/settings/admin');
  });

  it('offers Install only where the browser can install', () => {
    renderRoot();
    expect(screen.queryByTestId('settings-row-install')).toBeNull();
  });

  it('offers Install on a browser with an install prompt and on iOS Safari', () => {
    install.state = 'prompt';
    const { unmount } = renderRoot();
    expect(screen.getByTestId('settings-row-install')).toBeInTheDocument();
    unmount();
    install.state = 'ios';
    renderRoot();
    expect(screen.getByTestId('settings-row-install')).toBeInTheDocument();
  });

  it('shows Legal only when the instance publishes legal pages', async () => {
    renderRoot();
    await waitFor(() => expect(screen.queryByTestId('settings-row-legal')).toBeNull());
    registration.legalEnabled = true;
    const { unmount } = renderRoot();
    unmount();
    renderRoot();
    expect(await screen.findByTestId('settings-row-legal')).toHaveAttribute('href', '/settings/legal');
  });

  it('shows the pending-request count on the Linked accounts row', () => {
    useAuthStore.setState({ pendingLinkRequests: 3 } as never);
    renderRoot();
    expect(screen.getByTestId('settings-row-linked')).toHaveTextContent('3');
  });

  it('shows the Todos manager only while todos are on', () => {
    renderRoot();
    expect(screen.queryByTestId('settings-row-todos')).toBeNull();
    useAuthStore.setState({ user: { ...user, todosEnabled: true } } as never);
    const { unmount } = renderRoot();
    expect(screen.getAllByTestId('settings-row-todos').length).toBeGreaterThan(0);
    unmount();
  });
});
