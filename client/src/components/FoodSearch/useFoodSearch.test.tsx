import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFoodSearch } from './useFoodSearch';

vi.mock('@/api/foods', () => ({ searchFoods: vi.fn() }));
import { searchFoods } from '@/api/foods';

const oats = { id: 5, name: 'Oats' };

function setup(initial: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return renderHook(({ q }) => useFoodSearch(q), { wrapper, initialProps: { q: initial } });
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.mocked(searchFoods).mockReset();
  vi.mocked(searchFoods).mockResolvedValue({ ok: true, foods: [oats] } as never);
});
afterEach(() => vi.useRealTimers());

describe('useFoodSearch', () => {
  it('waits 150 ms after the last keystroke before asking the server', async () => {
    const { result, rerender } = setup('');
    rerender({ q: 'oa' });
    act(() => { vi.advanceTimersByTime(149); });
    expect(result.current.active).toBe(false);
    expect(searchFoods).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    await waitFor(() => expect(searchFoods).toHaveBeenCalledOnce());
    expect(vi.mocked(searchFoods).mock.calls[0]![0]).toBe('oa');
    await waitFor(() => expect(result.current.foods).toEqual([oats]));
  });

  it('restarts the wait on every keystroke and searches only the final term', async () => {
    const { rerender } = setup('');
    rerender({ q: 'oa' });
    act(() => { vi.advanceTimersByTime(100); });
    rerender({ q: 'oat' });
    act(() => { vi.advanceTimersByTime(100); });
    expect(searchFoods).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(50); });
    await waitFor(() => expect(searchFoods).toHaveBeenCalledOnce());
    expect(vi.mocked(searchFoods).mock.calls[0]![0]).toBe('oat');
  });

  it('does not search below two characters', () => {
    const { result, rerender } = setup('');
    rerender({ q: 'o' });
    act(() => { vi.advanceTimersByTime(500); });
    expect(result.current.active).toBe(false);
    expect(searchFoods).not.toHaveBeenCalled();
  });
});
