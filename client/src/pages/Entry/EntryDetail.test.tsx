import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EntryComponent } from '@/types';
import type { EntryDetailResponse } from '@/api/entries';
import { StackRootContext } from '@/components/shell/StackRootContext';
import EntryDetail from './EntryDetail';
import AddComponentPage from './AddComponentPage';

vi.mock('@/hooks/useAuth', () => ({
  useRequireAuth: () => ({ user: { id: 1, timezone: 'UTC' }, isLoading: false }),
  useAuth: () => ({ user: { id: 1, timezone: 'UTC' } }),
}));
vi.mock('@/hooks/useDashboardConfig', () => ({
  useDashboardConfig: () => ({
    data: {
      autoCalcCalories: false, enabledMacros: ['protein', 'fiber'], todayStr: '2026-08-30',
      sharedViews: [{ userId: 42, label: 'Sam', isSelf: false }],
    },
  }),
}));
vi.mock('@/api/entries', () => ({
  getEntry: vi.fn(),
  updateEntry: vi.fn(),
  updateComponentGrams: vi.fn(),
  deleteComponent: vi.fn(),
  addComponent: vi.fn(),
  setEatenAt: vi.fn(),
  deleteEntry: vi.fn(),
  createEntry: vi.fn(),
}));
vi.mock('@/api/savedFoods', () => ({ saveEntryAsFood: vi.fn() }));
vi.mock('@/api/foods', () => ({ searchFoods: vi.fn() }));

import { addComponent, deleteComponent, getEntry, setEatenAt, updateComponentGrams, updateEntry } from '@/api/entries';
import { searchFoods } from '@/api/foods';

const oats: EntryComponent = {
  id: 11, food_id: 5, name: 'Oats', grams: 50, calories_per_100g: 372,
  macros_per_100g: { protein_g: 13.5, carbs_g: 58, fat_g: 7, fiber_g: 10, sugar_g: 1 },
};
const milk: EntryComponent = {
  id: 12, food_id: null, name: 'Milk', grams: 200, calories_per_100g: 64,
  macros_per_100g: { protein_g: 3.4, carbs_g: 5, fat_g: 3.5, fiber_g: null, sugar_g: 5 },
};

function detail(components: EntryComponent[], over: Partial<EntryDetailResponse['entry']> = {}): EntryDetailResponse {
  return {
    ok: true,
    caloriesEnabled: true,
    enabledMacros: ['protein', 'fiber'],
    entry: {
      id: 7, date: '2026-08-30', calories: 314, name: 'Porridge', eaten_at: '2026-08-30T07:30:00Z', local_time: '7:30 AM',
      macros: { protein_g: 14, carbs_g: 39, fat_g: 11, fiber_g: 5, sugar_g: 11 },
      components, ...over,
    },
  };
}

// Mounted like AppShell does, so pushed layers have somewhere to portal to.
function Shell({ children }: { children: React.ReactNode }) {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  return (
    <>
      <StackRootContext.Provider value={root}>{children}</StackRootContext.Provider>
      <div id="stack-root" ref={setRoot} />
    </>
  );
}

function renderPage(path = '/today/entries/7') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Shell>
          <Routes>
            <Route path="/today" element={<p>today</p>} />
            <Route path="/today/entries/:id" element={<EntryDetail />}>
              <Route path="add" element={<AddComponentPage />} />
            </Route>
          </Routes>
        </Shell>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('EntryDetail', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('shows the meal totals, including fiber, and one row per component', async () => {
    vi.mocked(getEntry).mockResolvedValue(detail([oats, milk]));
    renderPage();

    expect(await screen.findByTestId('meal-title')).toHaveTextContent('Porridge');
    expect(within(screen.getByTestId('meal-total-fiber')).getByText('5')).toBeInTheDocument();
    expect(within(screen.getByTestId('meal-total-protein')).getByText('14')).toBeInTheDocument();
    // Only oats know fiber, so the total is flagged as a lower bound.
    expect(screen.getByTestId('meal-total-fiber')).toHaveAttribute('title', expect.stringMatching(/only 1 of 2/i));
    expect(screen.getByTestId('meal-total-protein')).not.toHaveAttribute('title');

    const rows = screen.getAllByTestId('meal-component');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByTestId('meal-component-kcal')).toHaveTextContent('186');
    expect(within(rows[1]).getByText('Ad hoc')).toBeInTheDocument();
  });

  it("asks the server for another account's entry when ?user= is set, and is read-only", async () => {
    vi.mocked(getEntry).mockResolvedValue(detail([oats]));
    renderPage('/today/entries/7?user=42');

    await screen.findByTestId('meal-title');
    expect(getEntry).toHaveBeenCalledWith(7, 42);
    expect(screen.getByText(/Sam's entry/)).toBeInTheDocument();
    expect(screen.queryByTestId('meal-add-component')).not.toBeInTheDocument();
    expect(screen.queryByTestId('entry-fields')).not.toBeInTheDocument();
    expect(screen.queryByTestId('meal-delete')).not.toBeInTheDocument();
    expect(screen.queryByTestId('meal-component-grams-input')).not.toBeInTheDocument();
    expect(screen.getByTestId('meal-component-grams')).toHaveTextContent('50 g');
  });

  it("sends the new grams and shows the server's recomputed totals", async () => {
    vi.mocked(getEntry).mockResolvedValue(detail([oats]));
    vi.mocked(updateComponentGrams).mockResolvedValue(
      detail([{ ...oats, grams: 100 }], { calories: 372, macros: { protein_g: 14, carbs_g: 58, fat_g: 7, fiber_g: 10, sugar_g: 1 } }),
    );
    renderPage();

    const input = await screen.findByTestId('meal-component-grams-input');
    await userEvent.clear(input);
    await userEvent.type(input, '100,5{Enter}');

    await waitFor(() => expect(updateComponentGrams).toHaveBeenCalledWith(7, 11, 100.5));
    // The calorie ring carries the server's new total, not a client-side guess.
    await waitFor(() => expect(screen.getByTestId('entry-kcal')).toHaveTextContent('372'));
  });

  it('does not send a change for an unchanged or invalid amount', async () => {
    vi.mocked(getEntry).mockResolvedValue(detail([oats]));
    renderPage();

    for (const text of ['50', '0', 'abc']) {
      const input = await screen.findByTestId('meal-component-grams-input');
      await userEvent.clear(input);
      await userEvent.type(input, `${text}{Enter}`);
    }
    expect(updateComponentGrams).not.toHaveBeenCalled();
  });

  it('asks before removing a component', async () => {
    vi.mocked(getEntry).mockResolvedValue(detail([oats, milk]));
    vi.mocked(deleteComponent).mockResolvedValue(detail([milk], { calories: 128 }));
    renderPage();

    // Touch swipes; with a mouse the row's remove button opens the same confirmation.
    const remove = (await screen.findAllByTestId('meal-component-remove'))[0];
    await userEvent.click(remove);
    expect(deleteComponent).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByTestId('meal-component-remove-confirm'));

    await waitFor(() => expect(deleteComponent).toHaveBeenCalledWith(7, 11));
    await waitFor(() => expect(screen.getAllByTestId('meal-component')).toHaveLength(1));
  });

  it('explains a direct entry instead of listing components, and edits its totals in place', async () => {
    vi.mocked(getEntry).mockResolvedValue(detail([], { name: 'Mensa', calories: 640 }));
    vi.mocked(updateEntry).mockResolvedValue({ ok: true });
    renderPage();

    expect(await screen.findByTestId('meal-direct')).toBeInTheDocument();
    expect(screen.queryByTestId('meal-component')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('meal-total-fiber')).getByText('5')).toBeInTheDocument();

    const kcal = screen.getByTestId('entry-amount-input');
    expect(kcal).toHaveAttribute('inputmode', 'tel');
    await userEvent.clear(kcal);
    await userEvent.type(kcal, '700');
    await userEvent.tab();
    await waitFor(() => expect(updateEntry).toHaveBeenCalledWith(7, { amount: '700' }));
  });

  it('renames the entry once, on blur, and not when nothing changed', async () => {
    vi.mocked(getEntry).mockResolvedValue(detail([oats]));
    vi.mocked(updateEntry).mockResolvedValue({ ok: true });
    renderPage();

    const name = await screen.findByTestId('meal-name-input');
    await userEvent.click(name);
    await userEvent.tab();
    expect(updateEntry).not.toHaveBeenCalled();

    await userEvent.clear(name);
    await userEvent.type(name, 'Oatmeal');
    await userEvent.tab();
    await waitFor(() => expect(updateEntry).toHaveBeenCalledWith(7, { name: 'Oatmeal' }));
  });

  it('adds a catalog food from the search page and returns to the meal', async () => {
    const banana = { ...milk, id: 13, food_id: 9, name: 'Banana', grams: 120 };
    vi.mocked(getEntry).mockResolvedValueOnce(detail([oats])).mockResolvedValue(detail([oats, banana]));
    vi.mocked(searchFoods).mockResolvedValue({
      ok: true,
      foods: [{
        id: 9, source: 'bls', source_code: 'H1', name: 'Banana', source_classification: 'F',
        calories_per_100g: 90, macros_per_100g: { protein_g: 1, carbs_g: 20, fat_g: 0.3, fiber_g: 2, sugar_g: 12 },
      }],
    });
    vi.mocked(addComponent).mockResolvedValue(detail([oats, banana]));
    renderPage();

    await userEvent.click(await screen.findByTestId('meal-add-component'));
    await userEvent.type(await screen.findByTestId('food-search-input'), 'Ban');
    await userEvent.click(await screen.findByTestId('food-search-result'));

    const grams = screen.getByTestId('food-search-grams');
    await userEvent.clear(grams);
    await userEvent.type(grams, '120');
    expect(screen.getByTestId('food-search-kcal')).toHaveTextContent('108');
    await userEvent.click(screen.getByTestId('food-search-add'));

    await waitFor(() => expect(addComponent).toHaveBeenCalledWith(7, { food_id: 9, grams: 120 }));
    expect(await screen.findAllByTestId('meal-component')).toHaveLength(2);
  });

  it('saves the eaten time once, when the time input loses focus', async () => {
    vi.mocked(getEntry).mockResolvedValue(detail([oats]));
    vi.mocked(setEatenAt).mockResolvedValue({ ok: true });
    renderPage();

    const input = await screen.findByTestId('meal-time-input');
    expect(input).toHaveAttribute('type', 'time');
    await userEvent.click(input);
    fireEvent.change(input, { target: { value: '08:15' } });
    expect(setEatenAt).not.toHaveBeenCalled();
    await userEvent.tab();

    await waitFor(() => expect(setEatenAt).toHaveBeenCalledTimes(1));
    expect(setEatenAt).toHaveBeenCalledWith(7, expect.stringMatching(/^2026-08-30T08:15:00[+-]\d\d:\d\d$/));
  });
});
