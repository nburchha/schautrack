import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AddSheet from './AddSheet';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 1, timezone: 'UTC' } }) }));
vi.mock('@/hooks/useDashboardConfig', () => ({
  useDashboardConfig: () => ({
    data: {
      todayStr: '2026-08-05', enabledMacros: ['protein'], caloriesEnabled: true, autoCalcCalories: false,
      hasAiEnabled: false, aiUsage: null, aiProviderName: null,
    },
  }),
}));
vi.mock('@/stores/authStore', () => ({ useAuthStore: (sel: (s: { barcodeEnabled: boolean }) => unknown) => sel({ barcodeEnabled: false }) }));
vi.mock('@/api/entries', () => ({ createEntry: vi.fn(), setEatenAt: vi.fn() }));
vi.mock('@/api/foods', () => ({ searchFoods: vi.fn() }));
vi.mock('@/api/savedFoods', () => ({ listSavedFoodsWithShared: vi.fn(), listSavedFoods: vi.fn(), trackSavedFood: vi.fn() }));

import { createEntry, setEatenAt } from '@/api/entries';
import { searchFoods } from '@/api/foods';
import { listSavedFoodsWithShared, trackSavedFood } from '@/api/savedFoods';

const oats = {
  id: 5, source: 'bls', source_code: null, name: 'Oats', source_classification: null, calories_per_100g: 372,
  macros_per_100g: { protein_g: 13.5, carbs_g: 58, fat_g: 7, fiber_g: 10, sugar_g: 1 },
};

function renderSheet(date = '2026-08-05') {
  const onClose = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AddSheet open onClose={onClose} date={date} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { onClose };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(searchFoods).mockResolvedValue({ ok: true, foods: [oats] } as never);
  vi.mocked(listSavedFoodsWithShared).mockResolvedValue({ ok: true, savedFoods: [] });
  vi.mocked(createEntry).mockResolvedValue({ ok: true, id: 1 });
});

async function pickOats(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByTestId('food-search-input'), 'oat');
  await user.click(await screen.findByTestId('food-search-result'));
  await user.click(screen.getByTestId('food-search-add'));
}

describe('AddSheet', () => {
  it('is the dialog named "Add food", before and after you leave the root page', async () => {
    const user = userEvent.setup();
    renderSheet();
    expect(screen.getByRole('dialog', { name: 'Add food' })).toBeInTheDocument();
    await user.click(screen.getByTestId('add-manual'));
    expect(screen.getByRole('dialog', { name: 'Add food' })).toBeInTheDocument();
    expect(screen.getByTestId('manual-entry')).toBeInTheDocument();
  });

  it('search → grams → basket → Log makes ONE entry with the picked food as a component', async () => {
    const user = userEvent.setup();
    const { onClose } = renderSheet();
    await user.type(screen.getByTestId('food-search-input'), 'oat');
    await user.click(await screen.findByTestId('food-search-result'));

    const grams = screen.getByTestId('food-search-grams');
    await user.clear(grams);
    await user.type(grams, '50');
    expect(screen.getByTestId('food-search-kcal')).toHaveTextContent('186');
    await user.click(screen.getByTestId('food-search-add'));

    const bar = await screen.findByTestId('basket-bar');
    expect(bar).toHaveTextContent('1 item · 186 kcal');
    await user.click(within(bar).getByTestId('basket-log'));

    await waitFor(() => expect(createEntry).toHaveBeenCalledOnce());
    expect(createEntry).toHaveBeenCalledWith({
      entry_date: '2026-08-05', eaten_at: undefined, entry_name: 'Oats', components: [{ food_id: 5, grams: 50 }],
    });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('keeps the basket when you go to a page and come back', async () => {
    const user = userEvent.setup();
    renderSheet();
    await pickOats(user);
    await screen.findByTestId('basket-bar');
    await user.click(screen.getByTestId('add-manual'));
    expect(screen.queryByTestId('basket-bar')).toBeNull();
    await user.click(screen.getByTestId('sheet-back'));
    expect(await screen.findByTestId('basket-bar')).toHaveTextContent('1 item');
  });

  it('logs each favorite as its own tracked entry, at the chosen time', async () => {
    vi.mocked(listSavedFoodsWithShared).mockResolvedValue({
      ok: true,
      savedFoods: [{ id: 9, name: 'Coffee', emoji: null, amount: 5, macros: { protein: null, carbs: null, fat: null, fiber: null, sugar: null }, use_count: 0, last_used_at: null, owner: null }],
    });
    vi.mocked(trackSavedFood).mockResolvedValue({ ok: true, entry: { id: 33 } as never });
    vi.mocked(setEatenAt).mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    // A past day starts at 09:00, so each favorite is moved to that time after it is tracked.
    renderSheet('2026-08-01');
    await user.click(await screen.findByTestId('favorite-add'));
    await user.click(screen.getByTestId('favorite-add'));
    const bar = await screen.findByTestId('basket-bar');
    // The same favorite twice is one line with quantity 2.
    expect(bar).toHaveTextContent('1 item · 10 kcal');
    await user.click(within(bar).getByTestId('basket-log'));

    await waitFor(() => expect(trackSavedFood).toHaveBeenCalledWith(9, '2026-08-01', 2));
    expect(setEatenAt).toHaveBeenCalledWith(33, '2026-08-01T09:00:00+00:00');
    expect(createEntry).not.toHaveBeenCalled();
  });

  it('shows no basket until something is picked', () => {
    renderSheet();
    expect(screen.queryByTestId('basket-bar')).toBeNull();
  });
});
