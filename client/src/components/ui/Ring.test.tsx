import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ActivityRing } from './Ring';

const arcs = (container: HTMLElement) => [...container.querySelectorAll<SVGCircleElement>('circle[data-ring-arc]')];

describe('ActivityRing', () => {
  it('keeps both arcs mounted at zero, so a later value sweeps in instead of popping in', () => {
    const { container, rerender } = render(<ActivityRing value={0} goal={2000} color="var(--tint)" />);
    expect(arcs(container)).toHaveLength(2);
    rerender(<ActivityRing value={1000} goal={2000} color="var(--tint)" />);
    expect(arcs(container)).toHaveLength(2);
  });

  it('hides an empty arc rather than drawing the round-cap dot of a zero-length dash', () => {
    const { container } = render(<ActivityRing value={0} goal={2000} color="var(--tint)" />);
    for (const arc of arcs(container)) expect(arc.style.opacity).toBe('0');
  });

  it('draws a filled arc as a unit-length dash pushed back by the unfilled fraction', async () => {
    const { container } = render(<ActivityRing value={1000} goal={2000} color="var(--tint)" />);
    const [base, lap] = arcs(container) as [SVGCircleElement, SVGCircleElement];
    expect(base.getAttribute('pathLength')).toBe('1');
    await new Promise((r) => setTimeout(r, 800));
    expect(Number(base.style.strokeDashoffset)).toBeCloseTo(0.5, 2);
    expect(base.style.opacity).toBe('1');
    expect(lap.style.opacity).toBe('0');
  });

  it('never overshoots a full ring', async () => {
    const { container } = render(<ActivityRing value={5000} goal={2000} color="var(--tint)" />);
    await new Promise((r) => setTimeout(r, 800));
    for (const arc of arcs(container)) {
      const off = Number(arc.style.strokeDashoffset);
      expect(off).toBeGreaterThanOrEqual(0);
      expect(off).toBeLessThanOrEqual(1);
    }
  });
});
