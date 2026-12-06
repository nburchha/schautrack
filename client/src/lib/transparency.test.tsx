import { afterEach, describe, expect, it } from 'vitest';
import {
  PROBE_MIN_FRAMES,
  createFrameProbe,
  getReduceTransparency,
  hasTransparencyChoice,
  initTransparency,
  percentile,
  setReduceTransparency,
  startFrameProbe,
} from './transparency';

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.transparency;
});

describe('reduce transparency', () => {
  it('is off by default and leaves <html> alone', () => {
    initTransparency();
    expect(getReduceTransparency()).toBe(false);
    expect(hasTransparencyChoice()).toBe(false);
    expect(document.documentElement.dataset.transparency).toBeUndefined();
  });

  it('sets the attribute and remembers the choice', () => {
    setReduceTransparency(true);
    expect(document.documentElement.dataset.transparency).toBe('reduced');
    expect(getReduceTransparency()).toBe(true);
  });

  it('re-applies a stored choice at startup', () => {
    localStorage.setItem('schautrack.reduceTransparency', '1');
    initTransparency();
    expect(document.documentElement.dataset.transparency).toBe('reduced');
  });

  it('turning it off removes the attribute but remembers that the user chose', () => {
    setReduceTransparency(true);
    setReduceTransparency(false);
    expect(document.documentElement.dataset.transparency).toBeUndefined();
    expect(getReduceTransparency()).toBe(false);
    expect(hasTransparencyChoice()).toBe(true);
  });
});

describe('percentile', () => {
  it('picks the nearest rank', () => {
    expect(percentile([], 0.95)).toBe(0);
    expect(percentile([5, 1, 3, 2, 4], 0.95)).toBe(5);
    expect(percentile(Array.from({ length: 100 }, (_, i) => i + 1), 0.95)).toBe(95);
  });
});

describe('createFrameProbe', () => {
  it('waits for enough frames, then judges once', () => {
    const verdicts: boolean[] = [];
    const probe = createFrameProbe((slow) => verdicts.push(slow));
    for (let i = 0; i < PROBE_MIN_FRAMES - 1; i++) probe.frame(40);
    expect(verdicts).toEqual([]);
    probe.frame(40);
    probe.frame(40);
    expect(verdicts).toEqual([true]);
  });

  it('calls a steady 60fps smooth, and tolerates a few dropped frames', () => {
    const verdicts: boolean[] = [];
    const probe = createFrameProbe((slow) => verdicts.push(slow));
    for (let i = 0; i < PROBE_MIN_FRAMES; i++) probe.frame(i % 30 === 0 ? 50 : 16.7);
    expect(verdicts).toEqual([false]);
  });

  it('ignores idle gaps rather than counting them as slow frames', () => {
    const verdicts: boolean[] = [];
    const probe = createFrameProbe((slow) => verdicts.push(slow));
    for (let i = 0; i < PROBE_MIN_FRAMES; i++) {
      probe.frame(16.7);
      probe.frame(2000);
    }
    expect(verdicts).toEqual([false]);
  });
});

describe('startFrameProbe', () => {
  /** A fake clock whose rAF fires frames of the given gap for as long as it is asked. */
  function fakeEnv(gap: number) {
    let t = 0;
    const listeners: (() => void)[] = [];
    const queue: ((t: number) => void)[] = [];
    return {
      env: {
        now: () => t,
        raf: (cb: (t: number) => void) => { queue.push(cb); },
        target: {
          addEventListener: (_: string, l: EventListenerOrEventListenerObject) => { listeners.push(l as () => void); },
          removeEventListener: () => undefined,
        } as unknown as Pick<Document, 'addEventListener' | 'removeEventListener'>,
      },
      scroll: () => listeners.forEach((l) => l()),
      run(frames: number) {
        for (let i = 0; i < frames && queue.length; i++) {
          t += gap;
          queue.shift()?.(t);
        }
      },
      // A scroll event every frame keeps the "still scrolling" window open.
      scrollFor(frames: number) {
        for (let i = 0; i < frames; i++) {
          this.scroll();
          this.run(1);
        }
      },
    };
  }

  it('turns transparency off when scrolling stays slow, once', () => {
    const f = fakeEnv(40);
    startFrameProbe(f.env);
    f.scrollFor(PROBE_MIN_FRAMES + 5);
    expect(document.documentElement.dataset.transparency).toBe('reduced');
    expect(localStorage.getItem('schautrack.transparencyProbed')).toBe('1');
  });

  it('leaves the glass alone when scrolling is smooth', () => {
    const f = fakeEnv(16);
    startFrameProbe(f.env);
    f.scrollFor(PROBE_MIN_FRAMES + 5);
    expect(document.documentElement.dataset.transparency).toBeUndefined();
    expect(localStorage.getItem('schautrack.transparencyProbed')).toBe('1');
  });

  it('never runs once the user has chosen, even to keep the glass', () => {
    setReduceTransparency(false);
    const f = fakeEnv(40);
    startFrameProbe(f.env);
    f.scrollFor(PROBE_MIN_FRAMES + 5);
    expect(document.documentElement.dataset.transparency).toBeUndefined();
  });
});
