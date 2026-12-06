import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useInstallPrompt } from './useInstallPrompt';

function fakeInstallEvent(outcome: 'accepted' | 'dismissed') {
  const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: string }>;
  };
  e.prompt = vi.fn().mockResolvedValue(undefined);
  e.userChoice = Promise.resolve({ outcome });
  return e;
}

describe('useInstallPrompt', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia;
  });
  afterEach(() => vi.restoreAllMocks());

  it('is unavailable until the browser offers an install', () => {
    const { result } = renderHook(() => useInstallPrompt());
    expect(result.current.state).toBe('unavailable');
  });

  it('holds the browser prompt back and installs on demand', async () => {
    const { result } = renderHook(() => useInstallPrompt());
    const event = fakeInstallEvent('accepted');
    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    expect(result.current.state).toBe('prompt');

    await act(async () => {
      await result.current.install();
    });
    expect(event.prompt).toHaveBeenCalledOnce();
    expect(result.current.state).toBe('installed');
  });

  it('remembers a dismissal', () => {
    const { result, unmount } = renderHook(() => useInstallPrompt());
    act(() => {
      window.dispatchEvent(fakeInstallEvent('dismissed'));
    });
    act(() => result.current.dismiss());
    expect(result.current.state).toBe('dismissed');
    unmount();

    const again = renderHook(() => useInstallPrompt());
    expect(again.result.current.state).toBe('dismissed');
  });

  it('reports installed inside the standalone app', () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
    const { result } = renderHook(() => useInstallPrompt());
    expect(result.current.state).toBe('installed');
  });
});
