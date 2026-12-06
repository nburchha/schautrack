import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { useAuthStore } from '@/stores/authStore';
import { useNavStore } from '@/stores/navStore';
import TabBar from './TabBar';

function Where() {
  return <div data-testid="where">{useLocation().pathname}</div>;
}

function renderBar(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <TabBar />
      <Where />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  useNavStore.getState().reset();
  useAuthStore.setState({ pendingLinkRequests: 0 });
});

describe('TabBar', () => {
  it('marks only the current tab, including from a pushed layer of that tab', () => {
    renderBar('/settings/account');
    expect(screen.getByTestId('tab-settings')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('tab-today')).not.toHaveAttribute('aria-current');
    expect(screen.getByTestId('tab-trends')).not.toHaveAttribute('aria-current');
  });

  it('shows the add button on a tab root only', () => {
    const { unmount } = renderBar('/today');
    expect(screen.getByTestId('add-button')).toBeInTheDocument();
    unmount();
    renderBar('/today/entries/7');
    expect(screen.queryByTestId('add-button')).toBeNull();
  });

  it('re-tapping the active tab pops to its root', async () => {
    renderBar('/settings/account');
    await userEvent.click(screen.getByTestId('tab-settings'));
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/settings$/);
  });

  it('opens a tab where it was last left', async () => {
    useNavStore.getState().setLastPath('settings', '/settings/account');
    renderBar('/today');
    await userEvent.click(screen.getByTestId('tab-settings'));
    expect(screen.getByTestId('where')).toHaveTextContent('/settings/account');
  });

  it('announces pending link requests on the settings tab', () => {
    useAuthStore.setState({ pendingLinkRequests: 2 });
    renderBar('/today');
    expect(screen.getByTestId('tab-settings')).toHaveTextContent(/2/);
  });
});
