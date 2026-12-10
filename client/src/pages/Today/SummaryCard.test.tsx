import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { DayGoal } from '@/types';
import SummaryCard from './SummaryCard';

const goal = (over: Partial<DayGoal> = {}): DayGoal => ({
  date: '2026-08-05',
  adjusted: false,
  reason: null,
  calories: 2000,
  baseCalories: null,
  macroGoals: { protein: 150, carbs: 250, fat: 70 },
  enabledMacros: ['protein', 'carbs', 'fat', 'sugar'],
  macroModes: {},
  goalThreshold: 10,
  caloriesEnabled: true,
  ...over,
});

const renderCard = (props: Partial<Parameters<typeof SummaryCard>[0]> = {}) =>
  render(
    <MemoryRouter>
      <SummaryCard goal={goal()} eatenCalories={1500} macroTotals={{ protein: 90, carbs: 100, fat: 30 }} {...props} />
    </MemoryRouter>,
  );

describe('SummaryCard', () => {
  it('shows what is left of the calorie goal', () => {
    renderCard();
    expect(screen.getByTestId('today-remaining')).toHaveTextContent('500');
    expect(screen.getByTestId('today-eaten')).toHaveTextContent('1,500');
  });

  it('steps the ring number down when it would touch the stroke', () => {
    renderCard({ eatenCalories: 950 });
    expect(screen.getByTestId('today-eaten')).toHaveClass('text-title1');
    renderCard({ eatenCalories: 1720 });
    expect(screen.getAllByTestId('today-eaten')[1]).toHaveClass('text-title2');
  });

  it('says how far over the goal the day is', () => {
    renderCard({ eatenCalories: 2300 });
    expect(screen.getByTestId('today-remaining')).toHaveTextContent('300');
    expect(screen.getByTestId('today-remaining').textContent).toMatch(/over/i);
  });

  it('draws a ring per tracked macro and leaves sugar out', () => {
    renderCard();
    expect(screen.getByTestId('today-macro-protein')).toBeInTheDocument();
    expect(screen.getByTestId('today-macro-carbs')).toBeInTheDocument();
    expect(screen.getByTestId('today-macro-fat')).toBeInTheDocument();
    expect(screen.queryByTestId('today-macro-sugar')).toBeNull();
  });

  it('is only a button when it can be edited', async () => {
    const onEdit = vi.fn();
    const { unmount } = renderCard({ onEdit });
    await userEvent.click(screen.getByTestId('today-edit'));
    expect(onEdit).toHaveBeenCalledOnce();
    unmount();
    renderCard();
    expect(screen.queryByTestId('today-edit')).toBeNull();
  });

  it('shows the adjusted-goal chip with its reason and base', () => {
    renderCard({ goal: goal({ adjusted: true, reason: 'Long run', baseCalories: 1800, calories: 2400 }) });
    const chip = screen.getByTestId('today-adjusted');
    expect(chip).toHaveTextContent('Long run');
    expect(chip).toHaveTextContent('1,800');
  });

  it('offers to turn tracking on when nothing is tracked', () => {
    renderCard({ goal: goal({ caloriesEnabled: false, enabledMacros: [] }) });
    expect(screen.queryByTestId('today-remaining')).toBeNull();
    expect(screen.getByRole('link')).toBeInTheDocument();
  });
});

describe('SummaryCard while the day loads', () => {
  it('keeps the card mounted but shows no numbers, no goal and no edit button', () => {
    renderCard({ loading: true, onEdit: vi.fn(), eatenCalories: 0, macroTotals: {} });
    expect(screen.getByTestId('today-panel-skeleton')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByTestId('today-panel')).toBeNull();
    expect(screen.queryByTestId('today-eaten')).toBeNull();
    expect(screen.queryByTestId('today-goal')).toBeNull();
    expect(screen.queryByTestId('today-remaining')).toBeNull();
    expect(screen.queryByTestId('today-edit')).toBeNull();
  });
});
