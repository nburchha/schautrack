import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isSystemPop, markAppBack, resetSystemBack, systemAnimatesHistoryPop } from './systemBack';

const pop = () => window.dispatchEvent(new PopStateEvent('popstate'));

function vendor(v: string) {
  vi.spyOn(navigator, 'vendor', 'get').mockReturnValue(v);
}

const WEBKIT = 'Apple Computer, Inc.';

function installed(on: boolean) {
  Object.defineProperty(navigator, 'standalone', { value: on, configurable: true });
}

/** A finger going down at x, as WebKit delivers it to the page. */
function touchAt(x: number) {
  window.dispatchEvent(Object.assign(new Event('touchstart'), { touches: [{ clientX: x }] }));
}

describe('systemBack', () => {
  beforeEach(() => {
    resetSystemBack();
    installed(true);
    vi.useFakeTimers();
    vi.setSystemTime(0);
    vi.spyOn(performance, 'now').mockImplementation(() => Date.now());
  });
  afterEach(() => {
    installed(false);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('knows which engines animate a history pop themselves', () => {
    vendor('Apple Computer, Inc.');
    expect(systemAnimatesHistoryPop()).toBe(true);
    vendor('Google Inc.');
    expect(systemAnimatesHistoryPop()).toBe(false);
    vendor('');
    expect(systemAnimatesHistoryPop()).toBe(false);
  });

  it('treats a pop the app did not start as the system\'s on WebKit', () => {
    vendor('Apple Computer, Inc.');
    expect(isSystemPop()).toBe(false);
    pop();
    expect(isSystemPop()).toBe(true);
  });

  describe('in a browser tab (no installed app)', () => {
    beforeEach(() => installed(false));

    it('keeps animating a pop with no edge touch before it: Safari\'s toolbar back has no system animation', () => {
      vendor(WEBKIT);
      pop();
      expect(isSystemPop()).toBe(false);
    });

    it('skips the animation for a pop that follows a touch at the left edge', () => {
      vendor(WEBKIT);
      touchAt(6);
      pop();
      expect(isSystemPop()).toBe(true);
    });

    it('ignores a touch that began away from the edge', () => {
      vendor(WEBKIT);
      touchAt(180);
      pop();
      expect(isSystemPop()).toBe(false);
    });

    it('forgets an edge touch after a few seconds', () => {
      vendor(WEBKIT);
      touchAt(6);
      vi.advanceTimersByTime(4000);
      pop();
      expect(isSystemPop()).toBe(false);
    });
  });

  it('keeps animating a pop the app started itself', () => {
    vendor('Apple Computer, Inc.');
    markAppBack();
    pop();
    expect(isSystemPop()).toBe(false);
  });

  it('consumes the app-back mark: the next pop is the system\'s again', () => {
    vendor('Apple Computer, Inc.');
    markAppBack();
    pop();
    pop();
    expect(isSystemPop()).toBe(true);
  });

  it('does not let an app back that never popped swallow a later system pop', () => {
    vendor('Apple Computer, Inc.');
    markAppBack();
    vi.advanceTimersByTime(1500);
    pop();
    expect(isSystemPop()).toBe(true);
  });

  it('is never a system pop where the engine has no system animation', () => {
    vendor('Google Inc.');
    pop();
    expect(isSystemPop()).toBe(false);
  });

  it('is only a system pop for a moment', () => {
    vendor('Apple Computer, Inc.');
    pop();
    expect(isSystemPop()).toBe(true);
    vi.advanceTimersByTime(900);
    expect(isSystemPop()).toBe(false);
  });
});
