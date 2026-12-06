import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SwipeToDelete } from './SwipeToDelete';

function setPointer(coarse: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: q.includes('coarse') ? coarse : false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
}

afterEach(() => vi.restoreAllMocks());

describe('SwipeToDelete', () => {
  it('adds the swipe layer on touch devices', () => {
    setPointer(true);
    render(<SwipeToDelete enabled onDelete={() => {}} label="Delete entry"><p>row</p></SwipeToDelete>);
    expect(screen.getByTestId('swipe-delete-content')).toBeInTheDocument();
    expect(screen.getByText('row')).toBeInTheDocument();
  });

  it('renders the row untouched with a mouse', () => {
    setPointer(false);
    render(<SwipeToDelete enabled onDelete={() => {}} label="Delete entry"><p>row</p></SwipeToDelete>);
    expect(screen.queryByTestId('swipe-delete-content')).toBeNull();
    expect(screen.getByText('row')).toBeInTheDocument();
  });

  it('renders the row untouched when swiping is disabled (read-only or editing)', () => {
    setPointer(true);
    render(<SwipeToDelete enabled={false} onDelete={() => {}} label="Delete entry"><p>row</p></SwipeToDelete>);
    expect(screen.queryByTestId('swipe-delete-content')).toBeNull();
  });
});
