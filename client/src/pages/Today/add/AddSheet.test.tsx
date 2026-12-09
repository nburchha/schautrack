import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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
  const tree = (open: boolean) => (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AddSheet open={open} onClose={onClose} date={date} />
      </MemoryRouter>
    </QueryClientProvider>
  );
  const { rerender } = render(tree(true));
  return { onClose, setOpen: (open: boolean) => rerender(tree(open)) };
}

// Reduced motion: animations land on their target in one frame, so a swipe has a settled sheet to start from.
beforeAll(() => {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce'),
    media: q,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
});

const sheetEl = () => screen.getByTestId('add-sheet');
const detentOf = () => sheetEl().getAttribute('data-detent');

async function settled() {
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
}

/** A long pull down on the content, as a finger would, back to the medium detent. */
function swipeDownToMedium() {
  const scroller = sheetEl().querySelector('[data-sheet-scroll]')!;
  const finger = (y: number) => ({ touches: [{ clientX: 100, clientY: y }], changedTouches: [{ clientX: 100, clientY: y }] });
  fireEvent.touchStart(scroller, finger(300));
  fireEvent.touchMove(scroller, finger(310));
  fireEvent.touchMove(scroller, finger(520));
  fireEvent.touchEnd(scroller, { touches: [], changedTouches: [{ clientX: 100, clientY: 520 }] });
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

  describe('detent', () => {
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
    afterEach(() => {
      if (original) Object.defineProperty(HTMLElement.prototype, 'offsetHeight', original);
      else delete (HTMLElement.prototype as unknown as Record<string, unknown>).offsetHeight;
    });

    it('opens as a medium sheet showing 62% of the screen', () => {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 800 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1000 });
      renderSheet();
      expect(detentOf()).toBe('medium');
      expect(sheetEl().style.getPropertyValue('--detent-offset')).toBe('180px');
    });

    it('expands when the search field gets focus', async () => {
      const user = userEvent.setup();
      renderSheet();
      expect(detentOf()).toBe('medium');
      await user.click(screen.getByTestId('food-search-input'));
      expect(detentOf()).toBe('large');
    });

    it('expands on the first character, before a search even starts', async () => {
      const user = userEvent.setup();
      renderSheet();
      fireEvent.change(screen.getByTestId('food-search-input'), { target: { value: 'o' } });
      expect(detentOf()).toBe('large');
      expect(searchFoods).not.toHaveBeenCalled();
      await user.clear(screen.getByTestId('food-search-input'));
    });

    it('expands again on typing after a swipe back down to medium, with the field still focused', async () => {
      const user = userEvent.setup();
      renderSheet();
      await settled();
      await user.type(screen.getByTestId('food-search-input'), 'oat');
      expect(detentOf()).toBe('large');
      swipeDownToMedium();
      expect(detentOf()).toBe('medium');
      // Already searching and already focused: only the keystroke can lift it.
      await user.type(screen.getByTestId('food-search-input'), 's');
      expect(detentOf()).toBe('large');
    });

    it('expands on the next one-character edit after a swipe down', async () => {
      const user = userEvent.setup();
      renderSheet();
      await settled();
      await user.type(screen.getByTestId('food-search-input'), 'o');
      swipeDownToMedium();
      expect(detentOf()).toBe('medium');
      await user.type(screen.getByTestId('food-search-input'), 'a');
      expect(detentOf()).toBe('large');
    });

    it('expands when a page is pushed, even after swiping down while a search is showing', async () => {
      const user = userEvent.setup();
      renderSheet();
      await settled();
      await user.type(screen.getByTestId('food-search-input'), 'oat');
      const result = await screen.findByTestId('food-search-result');
      swipeDownToMedium();
      expect(detentOf()).toBe('medium');
      await user.click(result);
      expect(screen.getByTestId('food-search-grams')).toBeInTheDocument();
      expect(detentOf()).toBe('large');
    });

    it('expands for a pushed page without any search too', async () => {
      const user = userEvent.setup();
      renderSheet();
      await user.click(screen.getByTestId('add-manual'));
      expect(detentOf()).toBe('large');
    });

    it('does not fight a swipe down: it stays medium until the next focus, keystroke or page', async () => {
      const user = userEvent.setup();
      renderSheet();
      await settled();
      await user.type(screen.getByTestId('food-search-input'), 'oat');
      swipeDownToMedium();
      await settled();
      expect(detentOf()).toBe('medium');
    });

    it('reopens at medium with a clean slate after closing from large', async () => {
      const user = userEvent.setup();
      const { setOpen } = renderSheet();
      await user.type(screen.getByTestId('food-search-input'), 'oat');
      await user.click(await screen.findByTestId('food-search-result'));
      expect(detentOf()).toBe('large');

      setOpen(false);
      await waitFor(() => expect(screen.queryByTestId('add-sheet')).toBeNull());
      setOpen(true);
      // Straight at medium on the first render, not large and then back.
      expect(detentOf()).toBe('medium');
      expect(screen.getByTestId('food-search-input')).toHaveValue('');
      expect(screen.queryByTestId('food-search-grams')).toBeNull();
      await settled();
      expect(detentOf()).toBe('medium');
    });
  });
});
