import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useEverTrue } from './useEverTrue';

describe('useEverTrue', () => {
  it('stays false until the flag is first true, then stays true', () => {
    const { result, rerender } = renderHook(({ f }) => useEverTrue(f), { initialProps: { f: false } });
    expect(result.current).toBe(false);
    rerender({ f: true });
    expect(result.current).toBe(true);
    rerender({ f: false });
    expect(result.current).toBe(true);
  });

  it('is true immediately when the flag starts true', () => {
    const { result } = renderHook(() => useEverTrue(true));
    expect(result.current).toBe(true);
  });
});
