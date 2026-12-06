import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePullToRefresh } from './usePullToRefresh';

function touch(type: 'touchstart' | 'touchmove' | 'touchend', y = 0, x = 0) {
  const e = new Event(type, { bubbles: true });
  Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : [{ clientX: x, clientY: y }] });
  document.dispatchEvent(e);
}

afterEach(() => {
  document.body.style.overflow = '';
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
});

describe('usePullToRefresh', () => {
  it('refreshes when pulled past the threshold from the top', async () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    renderHook(() => usePullToRefresh({ onRefresh, enabled: true }));

    await act(async () => {
      touch('touchstart', 0);
      touch('touchmove', 300);
      touch('touchend');
    });
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  it('ignores a short pull', async () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    renderHook(() => usePullToRefresh({ onRefresh, enabled: true }));
    await act(async () => {
      touch('touchstart', 0);
      touch('touchmove', 60);
      touch('touchend');
    });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('does not start when the page is scrolled', async () => {
    Object.defineProperty(window, 'scrollY', { value: 200, configurable: true });
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    renderHook(() => usePullToRefresh({ onRefresh, enabled: true }));
    await act(async () => {
      touch('touchstart', 0);
      touch('touchmove', 300);
      touch('touchend');
    });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('does not start while a sheet holds the scroll lock', async () => {
    document.body.style.overflow = 'hidden';
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    renderHook(() => usePullToRefresh({ onRefresh, enabled: true }));
    await act(async () => {
      touch('touchstart', 0);
      touch('touchmove', 300);
      touch('touchend');
    });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('treats a mostly-horizontal drag as a swipe, not a pull', async () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    renderHook(() => usePullToRefresh({ onRefresh, enabled: true }));
    await act(async () => {
      touch('touchstart', 0, 0);
      touch('touchmove', 150, 400);
      touch('touchend');
    });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('is inert when disabled (browser tab)', async () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    renderHook(() => usePullToRefresh({ onRefresh, enabled: false }));
    await act(async () => {
      touch('touchstart', 0);
      touch('touchmove', 300);
      touch('touchend');
    });
    expect(onRefresh).not.toHaveBeenCalled();
  });
});
