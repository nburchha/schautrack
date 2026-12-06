import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DayEntriesResponse } from '@/types';
import { useDashboardStore } from '@/stores/dashboardStore';

const user = { id: 1, timezone: 'UTC', bodyFatEnabled: false };
vi.mock('@/hooks/useAuth', () => ({
  useRequireAuth: () => ({ user, isLoading: false }),
  useAuth: () => ({ user }),
}));
vi.mock('@/stores/authStore', () => ({ useAuthStore: (sel: (s: { barcodeEnabled: boolean }) => unknown) => sel({ barcodeEnabled: false }) }));
vi.mock('@/api/entries', () => ({
  getDashboard: vi.fn(),
  getDayEntries: vi.fn(),
  getEntry: vi.fn(),
  deleteEntry: vi.fn(),
  createEntry: vi.fn(),
}));
vi.mock('@/api/overview', () => ({ getOverview: vi.fn() }));
vi.mock('@/api/weight', () => ({ getWeightDay: vi.fn(), upsertWeight: vi.fn(), deleteWeight: vi.fn() }));
vi.mock('@/api/todos', () => ({ getTodosDay: vi.fn(), toggleTodo: vi.fn(), getTodos: vi.fn() }));
vi.mock('@/api/notes', () => ({ getNote: vi.fn(), saveNote: vi.fn() }));
vi.mock('@/api/savedFoods', () => ({ listSavedFoodsWithShared: vi.fn(), listSavedFoods: vi.fn(), trackSavedFood: vi.fn() }));
vi.mock('@/api/foods', () => ({ searchFoods: vi.fn() }));
vi.mock('@/api/goals', () => ({ getRecentGoals: vi.fn(), setDayGoal: vi.fn(), resetDayGoal: vi.fn() }));

import { getDashboard, getDayEntries } from '@/api/entries';
import { getOverview } from '@/api/overview';
import { getWeightDay } from '@/api/weight';
import { getTodosDay } from '@/api/todos';
import { getNote } from '@/api/notes';
import { listSavedFoodsWithShared } from '@/api/savedFoods';
import { StackRootContext } from '@/components/shell/StackRootContext';
import Today from './Today';

// 2026-08-05 is a Wednesday.
const TODAY = '2026-08-05';

const dayResponse = (date: string, entries: DayEntriesResponse['entries'] = []): DayEntriesResponse => ({
  ok: true,
  date,
  entries,
  goal: {
    date, adjusted: false, reason: null, calories: 2000, baseCalories: null,
    macroGoals: { protein: 120 }, enabledMacros: ['protein'], macroModes: {}, goalThreshold: 10, caloriesEnabled: true,
  },
});

function Where() {
  const loc = useLocation();
  return <div data-testid="where">{loc.pathname + loc.search}</div>;
}

function renderToday(initial = '/today') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initial]}>
        <Where />
        <StackRootContext.Provider value={document.body}>
          <Today />
        </StackRootContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  useDashboardStore.setState({ selectedDate: TODAY });
  vi.mocked(getDashboard).mockResolvedValue({
    todayStr: TODAY, timeZone: 'UTC', weightUnit: 'kg', enabledMacros: ['protein'], caloriesEnabled: true, autoCalcCalories: false,
    hasAiEnabled: false, aiUsage: null, aiProviderName: null, sharedViews: [],
  } as never);
  vi.mocked(getDayEntries).mockImplementation(async (_u, date) => dayResponse(date, date === TODAY
    ? [{ id: 1, date, time: '08:10', amount: 420, name: 'Porridge', macros: { protein: 18 } }]
    : []));
  vi.mocked(getOverview).mockResolvedValue({
    ok: true, userId: 1, dailyGoal: 2000, goalThreshold: 10, todayTotal: 420, todayStr: TODAY, goalStatus: 'under', goalDelta: null,
    dailyStats: [{ date: TODAY, total: 420, status: 'under', overThreshold: false }], dayOptions: [], range: { start: '2026-08-03', end: '2026-08-09' },
  });
  vi.mocked(getWeightDay).mockResolvedValue({ ok: true, entry: null, lastWeight: null } as never);
  vi.mocked(getTodosDay).mockResolvedValue({ ok: true, enabled: false, todos: [] });
  vi.mocked(getNote).mockResolvedValue({ ok: true, content: '', enabled: false });
  vi.mocked(listSavedFoodsWithShared).mockResolvedValue({ ok: true, savedFoods: [] });
});

describe('Today', () => {
  it('shows the day: title, summary, meals, and the week with today selected', async () => {
    renderToday();
    expect(await screen.findByTestId('today-title')).toHaveTextContent('Today');
    expect(await screen.findByTestId('entry-row')).toHaveTextContent('Porridge');
    expect(screen.getByTestId('today-remaining')).toHaveTextContent('1,580');
    expect(screen.getByTestId(`week-day-${TODAY}`)).toHaveAttribute('aria-pressed', 'true');
    // The week is Monday-first; days after today cannot be opened.
    expect(screen.getByTestId('week-day-2026-08-03')).toBeEnabled();
    expect(screen.getByTestId('week-day-2026-08-06')).toBeDisabled();
  });

  it('opens another day from the strip, and titles it by its weekday', async () => {
    const u = userEvent.setup();
    renderToday();
    await screen.findByTestId('entry-row');
    await u.click(screen.getByTestId('week-day-2026-08-03'));

    await waitFor(() => expect(getDayEntries).toHaveBeenCalledWith(1, '2026-08-03'));
    expect(screen.getByTestId('today-title')).toHaveTextContent(/Monday/);
    await waitFor(() => expect(screen.queryByTestId('entry-row')).toBeNull());
    expect(screen.getByTestId('entries-empty')).toBeInTheDocument();
  });

  it('calls yesterday "Yesterday"', async () => {
    const u = userEvent.setup();
    renderToday();
    await screen.findByTestId('entry-row');
    await u.click(screen.getByTestId('week-day-2026-08-04'));
    expect(await screen.findByText('Yesterday', { selector: 'h1' })).toBeInTheDocument();
  });

  it('opens the Add sheet for ?add=1 and drops the flag so a reload does not reopen it', async () => {
    renderToday('/today?add=1');
    expect(await screen.findByRole('dialog', { name: 'Add food' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/today$/));
  });

  it('shows ?date= and drops it from the URL', async () => {
    renderToday('/today?date=2026-08-03');
    await waitFor(() => expect(getDayEntries).toHaveBeenCalledWith(1, '2026-08-03'));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/today$/));
  });

  it('hides categories the account has switched off', async () => {
    renderToday();
    await screen.findByTestId('entry-row');
    expect(screen.queryByTestId('todos-section')).toBeNull();
    expect(screen.queryByTestId('note-section')).toBeNull();
  });
});
