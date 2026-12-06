import { afterEach, describe, expect, it, vi } from 'vitest';

// Node environment: provide just the globals haptics reads.
function stubBrowser(opts: { vibrate?: boolean; reduced?: boolean }) {
  const vibrate = vi.fn();
  vi.stubGlobal('navigator', opts.vibrate ? { vibrate } : {});
  vi.stubGlobal('window', { matchMedia: () => ({ matches: !!opts.reduced }) });
  return vibrate;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('haptic', () => {
  it('vibrates where the platform supports it', async () => {
    const vibrate = stubBrowser({ vibrate: true });
    const { haptic } = await import('./haptics');
    haptic('tap');
    expect(vibrate).toHaveBeenCalledWith(8);
  });

  it('stays silent under prefers-reduced-motion', async () => {
    const vibrate = stubBrowser({ vibrate: true, reduced: true });
    const { haptic } = await import('./haptics');
    haptic('success');
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('never throws on devices without any haptics', async () => {
    stubBrowser({});
    vi.stubGlobal('document', {
      createElement: () => ({ setAttribute() {}, style: {}, click() { throw new Error('nope'); } }),
      body: { appendChild() {} },
    });
    const { haptic } = await import('./haptics');
    expect(() => haptic('tap')).not.toThrow();
  });
});
