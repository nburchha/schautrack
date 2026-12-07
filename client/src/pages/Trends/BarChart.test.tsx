import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import BarChart from './BarChart';
import { buildBars } from './insights';

const bars = buildBars(
  [
    { date: '2026-01-01', total: 2000, status: 'under', overThreshold: false },
    { date: '2026-01-02', total: 3200, status: 'over_threshold', overThreshold: true },
    { date: '2026-01-04', total: 700, status: 'under', overThreshold: false },
  ],
  '2026-01-01',
  '2026-01-04',
  '2026-01-04',
);

const props = { bars, goal: 2200, onSelect: () => undefined, barLabel: (b: { date: string; total: number | null }) => `${b.date}: ${b.total ?? 'none'}` };

describe('BarChart', () => {
  it('draws no bar for a day without entries — a gap, not a zero', () => {
    const { container } = render(<BarChart {...props} />);
    const gap = screen.getByTestId('bar-2026-01-03');
    expect(gap).toHaveAttribute('data-state', 'gap');
    // The hit column only: nothing coloured inside it.
    expect(gap.querySelectorAll('rect.fill-tint, rect.fill-red')).toHaveLength(0);
    expect(container.querySelectorAll('rect.fill-tint, rect.fill-red')).toHaveLength(2 + 1); // 2026-01-01 ok, 01-02 over, today
  });

  it('turns a day past the threshold red and every other logged day tint', () => {
    render(<BarChart {...props} />);
    expect(screen.getByTestId('bar-2026-01-02').querySelector('rect.fill-red')).not.toBeNull();
    expect(screen.getByTestId('bar-2026-01-01').querySelector('rect.fill-tint')).not.toBeNull();
  });

  it('draws today lighter', () => {
    render(<BarChart {...props} />);
    const today = screen.getByTestId('bar-2026-01-04');
    expect(today).toHaveAttribute('data-today', 'true');
    expect(today.querySelector('rect.opacity-45')).not.toBeNull();
    expect(screen.getByTestId('bar-2026-01-01').querySelector('rect.opacity-45')).toBeNull();
  });

  it('shows the goal line only when there is a goal', () => {
    const { rerender } = render(<BarChart {...props} />);
    expect(screen.getByTestId('bar-goal-line')).toBeInTheDocument();
    rerender(<BarChart {...props} goal={null} />);
    expect(screen.queryByTestId('bar-goal-line')).toBeNull();
  });

  it('selects a day when its column is activated, gaps included', async () => {
    const onSelect = vi.fn();
    render(<BarChart {...props} onSelect={onSelect} />);
    await userEvent.click(screen.getByTestId('bar-2026-01-03'));
    expect(onSelect).toHaveBeenCalledWith('2026-01-03');
  });

  it('is keyboard operable for a short span and hides the slivers from assistive tech for a long one', () => {
    const { rerender } = render(<BarChart {...props} />);
    expect(screen.getByRole('button', { name: '2026-01-01: 2000' })).toHaveAttribute('tabindex', '0');
    const long = buildBars([], '2026-01-01', '2026-03-15', '2026-03-15');
    rerender(<BarChart {...props} bars={long} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
