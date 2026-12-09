import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Sheet, type Detent } from './Sheet';

// Reduced motion: every animation lands on its target in one frame, so a test
// can read where the sheet settled.
beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: q.includes('reduce'),
    media: q,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
});

let nowSpy: ReturnType<typeof vi.spyOn> | undefined;
afterEach(() => {
  nowSpy?.mockRestore();
  nowSpy = undefined;
  vi.restoreAllMocks();
});

// react-remove-scroll (Radix's scroll lock) also reads changedTouches.
const finger = (clientX: number, clientY: number) => ({ touches: [{ clientX, clientY }], changedTouches: [{ clientX, clientY }] });

type Props = Partial<Parameters<typeof Sheet>[0]>;

function Harness(props: Props) {
  return (
    <Sheet open onClose={() => undefined} title="Test sheet" {...props}>
      <p>content</p>
    </Sheet>
  );
}

const panel = () => screen.getByRole('dialog');
const scroller = () => panel().querySelector('[data-sheet-scroll]') as HTMLElement;
const detentOf = () => panel().getAttribute('data-detent');

async function settled() {
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
}

/**
 * One finger: touch down at the first point, move through the rest, lift at
 * `releaseAt` (ms). Times are fed to performance.now so velocity is exact.
 * Returns whether the sheet took the gesture over (it locks the content's
 * scrolling for as long as it holds the finger). Radix's own scroll lock also
 * cancels touchmoves, so the event's default-prevented flag cannot tell.
 */
function swipe(target: Element, points: Array<[t: number, y: number]>, releaseAt: number) {
  nowSpy ??= vi.spyOn(performance, 'now');
  const [first, ...rest] = points;
  const [, startY] = first!;
  nowSpy.mockReturnValue(first![0]);
  fireEvent.touchStart(target, finger(100, startY));
  for (const [t, y] of rest) {
    nowSpy.mockReturnValue(t);
    fireEvent.touchMove(target, finger(100, y));
  }
  const took = scroller().style.overflowY === 'hidden';
  nowSpy.mockReturnValue(releaseAt);
  fireEvent.touchEnd(target, { touches: [], changedTouches: [{ clientX: 100, clientY: 0 }] });
  return took;
}

describe('Sheet detents', () => {
  it('opens at its first detent: large by default, medium when listed first', () => {
    const { unmount } = render(<Harness />);
    expect(detentOf()).toBe('large');
    unmount();
    render(<Harness detents={['medium', 'large']} />);
    expect(detentOf()).toBe('medium');
  });

  describe('medium height', () => {
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
    beforeEach(() => {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 800 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1000 });
    });
    afterEach(() => {
      if (original) Object.defineProperty(HTMLElement.prototype, 'offsetHeight', original);
      else delete (HTMLElement.prototype as unknown as Record<string, unknown>).offsetHeight;
    });

    it('sits below the large detent by the full height minus mediumRatio of the screen', () => {
      const { unmount } = render(<Harness detents={['medium', 'large']} mediumRatio={0.5} />);
      expect(panel().style.getPropertyValue('--detent-offset')).toBe('300px');
      unmount();
      render(<Harness detents={['medium', 'large']} mediumRatio={0.62} />);
      expect(panel().style.getPropertyValue('--detent-offset')).toBe('180px');
    });

    it('has no offset at the large detent', () => {
      render(<Harness detents={['medium', 'large']} detent="large" />);
      expect(panel().style.getPropertyValue('--detent-offset')).toBe('0px');
    });
  });

  it('is controlled by `detent`: a swipe asks via onDetentChange but the owner decides', async () => {
    const onDetentChange = vi.fn();
    render(<Harness detents={['medium', 'large']} detent="large" onDetentChange={onDetentChange} />);
    await settled();
    expect(onDetentChange).not.toHaveBeenCalled();
    expect(detentOf()).toBe('large');
    // Content at the top, pulled down: asks for medium, stays large until told, and springs back to rest.
    nowSpy = vi.spyOn(performance, 'now').mockReturnValue(0);
    fireEvent.touchStart(scroller(), finger(100, 300));
    nowSpy.mockReturnValue(10);
    fireEvent.touchMove(scroller(), finger(100, 310));
    nowSpy.mockReturnValue(400);
    fireEvent.touchMove(scroller(), finger(100, 460));
    await settled();
    expect(panel().style.transform).toContain('150px');
    nowSpy.mockReturnValue(410);
    fireEvent.touchEnd(scroller(), { touches: [], changedTouches: [{ clientX: 100, clientY: 460 }] });
    expect(onDetentChange).toHaveBeenCalledWith('medium');
    expect(detentOf()).toBe('large');
    await settled();
    expect(panel().style.transform).not.toContain('150');
    expect(['', 'none', 'translateY(0px)']).toContain(panel().style.transform);
  });

  it('allows a controlled owner to open directly at large without overriding to the first detent', async () => {
    const onDetentChange = vi.fn();
    const { rerender } = render(<Harness open={false} detents={['medium', 'large']} detent="large" onDetentChange={onDetentChange} />);
    rerender(<Harness open detents={['medium', 'large']} detent="large" onDetentChange={onDetentChange} />);
    await settled();
    expect(detentOf()).toBe('large');
    expect(onDetentChange).not.toHaveBeenCalled();
  });

  it('follows the owner when `detent` changes', () => {
    const { rerender } = render(<Harness detents={['medium', 'large']} detent="medium" />);
    expect(detentOf()).toBe('medium');
    rerender(<Harness detents={['medium', 'large']} detent="large" />);
    expect(detentOf()).toBe('large');
  });

  it('reopens at its first detent after being closed from large, without passing through large', async () => {
    const seen: Array<string | null> = [];
    const { rerender } = render(<Harness detents={['medium', 'large']} />);
    await settled();
    swipe(scroller(), [[0, 300], [10, 290], [30, 200]], 40); // fast pull up
    expect(detentOf()).toBe('large');

    rerender(<Harness open={false} detents={['medium', 'large']} />);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    rerender(<Harness detents={['medium', 'large']} />);
    seen.push(detentOf());
    await settled();
    seen.push(detentOf());
    expect(seen).toEqual(['medium', 'medium']);
  });

  it('tells a controlling owner to go back to the first detent on reopen', async () => {
    const onDetentChange = vi.fn();
    const { rerender } = render(<Harness detents={['medium', 'large']} detent="large" onDetentChange={onDetentChange} />);
    onDetentChange.mockClear();
    rerender(<Harness open={false} detents={['medium', 'large']} detent="large" onDetentChange={onDetentChange} />);
    expect(onDetentChange).toHaveBeenCalledWith('medium');
  });
});

describe('Sheet swipe anywhere', () => {
  const sheet = (props: Props = {}) => render(<Harness detents={['medium', 'large']} {...props} />);

  it('a quick pull up on a medium sheet expands it', async () => {
    sheet();
    await settled();
    swipe(scroller(), [[0, 300], [10, 290], [40, 200]], 50);
    expect(detentOf()).toBe('large');
  });

  it('a pull down on a large sheet scrolled to the top collapses it to medium, not dismiss', async () => {
    const onClose = vi.fn();
    sheet({ detent: undefined, onClose });
    await settled();
    swipe(scroller(), [[0, 300], [10, 290], [30, 200]], 40);
    expect(detentOf()).toBe('large');
    swipe(scroller(), [[100, 300], [110, 310], [400, 460]], 410); // slow, far
    expect(detentOf()).toBe('medium');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('a long pull down on a medium sheet dismisses it', async () => {
    const onClose = vi.fn();
    sheet({ onClose });
    await settled();
    swipe(scroller(), [[0, 300], [10, 310], [400, 460]], 410);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('a fast flick down dismisses even over a short distance', async () => {
    const onClose = vi.fn();
    sheet({ onClose });
    await settled();
    swipe(scroller(), [[0, 300], [10, 310], [20, 340]], 30);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('ignores the speed of a drag that paused before letting go', async () => {
    const onClose = vi.fn();
    sheet({ onClose });
    await settled();
    // 3000 px/s while moving, then the finger rests for 370 ms before lifting.
    swipe(scroller(), [[0, 300], [10, 310], [20, 340]], 390);
    expect(onClose).not.toHaveBeenCalled();
    expect(detentOf()).toBe('medium');
  });

  it('ignores the speed of a paused upward drag too, so a gentle release does not expand', async () => {
    sheet();
    await settled();
    swipe(scroller(), [[0, 300], [10, 290], [20, 280]], 390);
    expect(detentOf()).toBe('medium');
  });

  it('does not take over a horizontal drag', async () => {
    const onClose = vi.fn();
    sheet({ onClose });
    await settled();
    nowSpy = vi.spyOn(performance, 'now').mockReturnValue(0);
    fireEvent.touchStart(scroller(), finger(100, 300));
    fireEvent.touchMove(scroller(), finger(180, 305));
    expect(scroller().style.overflowY).toBe('');
    fireEvent.touchEnd(scroller(), { touches: [], changedTouches: [{ clientX: 180, clientY: 305 }] });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('leaves a scrolled sheet to its content until it is back at the top', async () => {
    sheet({ detent: 'large' });
    await settled();
    Object.defineProperty(scroller(), 'scrollTop', { configurable: true, value: 40 });
    expect(swipe(scroller(), [[0, 300], [10, 310]], 20)).toBe(false); // content scrolls
    Object.defineProperty(scroller(), 'scrollTop', { configurable: true, value: 0 });
    expect(swipe(scroller(), [[100, 300], [110, 310]], 120)).toBe(true); // the sheet took it
  });

  it('leaves a scrolled nested scroller to itself', async () => {
    render(
      <Sheet open onClose={() => undefined} title="Test sheet" detents={['large']}>
        <div data-testid="inner" style={{ overflowY: 'auto' }}>
          <p>row</p>
        </div>
      </Sheet>,
    );
    await settled();
    const inner = screen.getByTestId('inner');
    Object.defineProperty(inner, 'scrollHeight', { configurable: true, value: 500 });
    Object.defineProperty(inner, 'clientHeight', { configurable: true, value: 100 });
    Object.defineProperty(inner, 'scrollTop', { configurable: true, value: 30 });
    expect(swipe(inner, [[0, 300], [10, 310]], 20)).toBe(false);
    Object.defineProperty(inner, 'scrollTop', { configurable: true, value: 0 });
    expect(swipe(inner, [[100, 300], [110, 310]], 120)).toBe(true);
  });

  it('never expands a sheet without a large detent, and leaves the upward drag to the content', async () => {
    const detents: Detent[] = ['medium'];
    sheet({ detents });
    await settled();
    expect(detentOf()).toBe('medium');
    expect(swipe(scroller(), [[0, 300], [10, 290], [30, 150]], 40)).toBe(false);
    expect(detentOf()).toBe('medium');
  });

  it('still dismisses a medium-only sheet with a pull down', async () => {
    const onClose = vi.fn();
    sheet({ detents: ['medium'], onClose });
    await settled();
    swipe(scroller(), [[0, 300], [10, 310], [400, 460]], 410);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('dismisses a large-only sheet with a pull down (there is no medium to fall back to)', async () => {
    const onClose = vi.fn();
    sheet({ detents: ['large'], onClose });
    await settled();
    swipe(scroller(), [[0, 300], [10, 310], [400, 460]], 410);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('cancels the sheet drag and unlocks scrolling if a second finger touches down mid-swipe', async () => {
    const onClose = vi.fn();
    sheet({ onClose });
    await settled();
    nowSpy = vi.spyOn(performance, 'now').mockReturnValue(0);
    fireEvent.touchStart(scroller(), finger(100, 300));
    nowSpy.mockReturnValue(10);
    fireEvent.touchMove(scroller(), finger(100, 310));
    nowSpy.mockReturnValue(20);
    fireEvent.touchMove(scroller(), finger(100, 360));
    expect(scroller().style.overflowY).toBe('hidden');
    await settled();
    expect(panel().style.transform).toContain('50px');

    fireEvent.touchStart(scroller(), {
      touches: [{ clientX: 100, clientY: 360 }, { clientX: 180, clientY: 360 }],
      changedTouches: [{ clientX: 180, clientY: 360 }],
    });
    expect(scroller().style.overflowY).toBe('');
    await settled();
    expect(panel().style.transform).not.toContain('50px');
    expect(['', 'none', 'translateY(0px)']).toContain(panel().style.transform);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.touchEnd(scroller(), {
      touches: [{ clientX: 100, clientY: 360 }],
      changedTouches: [{ clientX: 180, clientY: 360 }],
    });
    fireEvent.touchEnd(scroller(), {
      touches: [],
      changedTouches: [{ clientX: 100, clientY: 360 }],
    });

    // Subsequent single-finger swipe still works normally.
    swipe(scroller(), [[100, 300], [110, 310], [120, 340]], 130);
    expect(onClose).toHaveBeenCalledOnce();
  });
});
