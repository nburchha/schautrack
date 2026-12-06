import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SettingsData } from '@/types';
import LinkedAccounts from './LinkedAccounts';

const settings = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/api/settings', () => ({ getSettings: () => Promise.resolve(settings.current) }));
vi.mock('@/api/links', () => ({ requestLink: vi.fn().mockResolvedValue({ ok: true }), respondToLink: vi.fn().mockResolvedValue({ ok: true }), removeLink: vi.fn().mockResolvedValue({ ok: true }) }));
vi.mock('@/stores/authStore', async (orig) => {
  const mod = await orig<typeof import('@/stores/authStore')>();
  return { ...mod, useAuthStore: Object.assign(mod.useAuthStore, { getState: () => ({ fetchUser: vi.fn() }) }) };
});

import { removeLink, requestLink, respondToLink } from '@/api/links';

const shares = { nutrition: true, weight: false, todos: false, notes: false, savedfoods: false };
function data(over: Partial<SettingsData> = {}): SettingsData {
  return {
    user: {} as SettingsData['user'], hasTempSecret: false, incomingRequests: [], outgoingRequests: [], acceptedLinks: [],
    maxLinks: 10, availableSlots: 9, timezones: [], linkFeedback: null, passwordFeedback: null, aiFeedback: null, emailFeedback: null, importFeedback: null,
    ...over,
  };
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><LinkedAccounts /></MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => vi.clearAllMocks());

describe('LinkedAccounts', () => {
  it('lists each person as a link to their day, by label when they have one', async () => {
    settings.current = data({
      acceptedLinks: [
        { linkId: 4, userId: 9, email: 'sam@example.com', label: 'Sam', timezone: 'UTC', macros_enabled: {}, macro_goals: {}, goal_threshold: null, shares },
        { linkId: 5, userId: 10, email: 'kim@example.com', label: null, timezone: 'UTC', macros_enabled: {}, macro_goals: {}, goal_threshold: null, shares },
      ],
    });
    renderPage();
    const sam = await screen.findByTestId('link-open-4');
    expect(sam).toHaveAttribute('href', '/settings/linked/4');
    expect(sam).toHaveTextContent('Sam');
    expect(sam).toHaveTextContent('sam@example.com');
    expect(screen.getByTestId('link-open-5')).toHaveTextContent('kim@example.com');
  });

  it('says so when nobody is linked and no request is open', async () => {
    settings.current = data();
    renderPage();
    expect(await screen.findByTestId('linked-empty')).toBeInTheDocument();
  });

  it('accepts and declines incoming requests, and cancels outgoing ones', async () => {
    settings.current = data({
      incomingRequests: [{ id: 21, email: 'in@example.com', created_at: '' }],
      outgoingRequests: [{ id: 22, email: 'out@example.com', created_at: '' }],
    });
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Accept' }));
    expect(respondToLink).toHaveBeenCalledWith(21, 'accept');
    await userEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(respondToLink).toHaveBeenCalledWith(21, 'decline');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(removeLink).toHaveBeenCalledWith(22);
  });

  it('sends a request for the typed email, and hides the field when no slot is left', async () => {
    settings.current = data();
    const { unmount } = renderPage();
    await userEvent.type(await screen.findByTestId('link-email'), 'new@example.com');
    await userEvent.click(screen.getByTestId('link-send'));
    expect(requestLink).toHaveBeenCalledWith('new@example.com');
    unmount();

    settings.current = data({ availableSlots: 0 });
    renderPage();
    await screen.findByTestId('linked-accounts');
    expect(screen.queryByTestId('link-email')).toBeNull();
  });
});
