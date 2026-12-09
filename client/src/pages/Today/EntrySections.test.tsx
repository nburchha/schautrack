import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { Entry } from '@/types';
import EntrySections, { entryFootnote } from './EntrySections';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 1, timezone: 'UTC' } }) }));
vi.mock('@/api/client', () => ({ api: vi.fn().mockResolvedValue({ ok: true }) }));

import { api } from '@/api/client';

const entry = (id: number, time: string, over: Partial<Entry> = {}): Entry => ({
  id, date: '2026-08-05', time, amount: 100, name: `Food ${id}`, macros: null, ...over,
});

function renderSections(entries: Entry[], props: Partial<Parameters<typeof EntrySections>[0]> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { client, ...render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <EntrySections
          entries={entries}
          enabledMacros={['protein', 'carbs']}
          caloriesEnabled
          canEdit
          entryHref={(e) => `/today/entries/${e.id}`}
          {...props}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  ) };
}

describe('EntrySections', () => {
  it('groups entries by part of the day, in the order of the day, and skips empty parts', () => {
    renderSections([entry(1, '19:00'), entry(2, '08:15'), entry(3, '08:40')]);
    const sections = screen.getAllByTestId(/^entry-section-/).map((s) => s.getAttribute('data-testid'));
    expect(sections).toEqual(['entry-section-breakfast', 'entry-section-dinner']);
    expect(within(screen.getByTestId('entry-section-breakfast')).getAllByTestId('entry-row')).toHaveLength(2);
  });

  it('totals each section in its header', () => {
    renderSections([entry(1, '08:00', { amount: 250 }), entry(2, '09:00', { amount: 150 })]);
    expect(within(screen.getByTestId('entry-section-breakfast')).getByText('400 kcal')).toBeInTheDocument();
  });

  it('opens an entry through a real link', () => {
    renderSections([entry(7, '12:00')]);
    expect(screen.getByTestId('entry-row')).toHaveAttribute('href', '/today/entries/7');
  });

  it('routes a linked person\'s entry to the page the caller chose, and cannot delete it', () => {
    renderSections([entry(7, '12:00')], { canEdit: false, entryHref: (e) => `/settings/linked/3/entries/${e.id}` });
    expect(screen.getByTestId('entry-row')).toHaveAttribute('href', '/settings/linked/3/entries/7');
  });

  describe('prefetching the detail page on press-down', () => {
    it('warms your own entry under the key the detail page reads', () => {
      vi.mocked(api).mockClear();
      const { client } = renderSections([entry(7, '12:00')]);
      expect(client.getQueryState(['entry', 7, null])).toBeUndefined();
      fireEvent.pointerDown(screen.getByTestId('entry-row'));
      expect(api).toHaveBeenCalledWith('/api/entries/7');
      expect(client.getQueryState(['entry', 7, null])).toBeDefined();
    });

    it('warms a linked person\'s entry too, for that person', () => {
      vi.mocked(api).mockClear();
      const { client } = renderSections([entry(7, '12:00')], { canEdit: false, viewUserId: 3, entryHref: (e) => `/settings/linked/3/entries/${e.id}` });
      fireEvent.pointerDown(screen.getByTestId('entry-row'));
      expect(api).toHaveBeenCalledWith('/api/entries/7?user=3');
      expect(client.getQueryState(['entry', 7, 3])).toBeDefined();
      expect(client.getQueryState(['entry', 7, null])).toBeUndefined();
    });
  });

  it('shows the empty state with an Add action only when adding is possible', async () => {
    const onAdd = vi.fn();
    const { unmount } = renderSections([], { onAdd });
    await userEvent.click(screen.getByRole('button', { name: 'Add food' }));
    expect(onAdd).toHaveBeenCalledOnce();
    unmount();
    renderSections([], { canEdit: false });
    expect(screen.getByTestId('entries-empty')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add food' })).toBeNull();
  });

  it('hides the kcal column when calories are not tracked', () => {
    renderSections([entry(1, '08:00')], { caloriesEnabled: false });
    expect(screen.queryByText('100')).toBeNull();
    expect(screen.queryByText(/kcal/)).toBeNull();
  });
});

describe('entryFootnote', () => {
  it('lists the time and the enabled macros the entry knows', () => {
    expect(entryFootnote(entry(1, '08:12', { macros: { protein: 20.4, carbs: 35, fat: 9 } }), ['protein', 'carbs', 'fiber'])).toBe('08:12 · P 20 · C 35');
  });
  it('is just the time for a direct entry without macros', () => {
    expect(entryFootnote(entry(1, '08:12'), ['protein'])).toBe('08:12');
  });
});
