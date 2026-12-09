import { fireEvent, render, screen } from '@testing-library/react';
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

  it('keeps the red strip invisible at rest, so it cannot tint the row\'s rounded corners', () => {
    setPointer(true);
    render(<SwipeToDelete enabled onDelete={() => {}} label="Delete entry"><p>row</p></SwipeToDelete>);
    expect(screen.getByTestId('swipe-delete-strip').style.opacity).toBe('0');
  });

  it('reveals the strip as soon as the row has moved', async () => {
    setPointer(true);
    render(<SwipeToDelete enabled onDelete={() => {}} label="Delete entry"><p>row</p></SwipeToDelete>);
    const content = screen.getByTestId('swipe-delete-content');
    const strip = screen.getByTestId('swipe-delete-strip');
    // Drive the row the way a finger does; the strip's opacity is derived from the row's x.
    const pointer = (type: string, x: number) => fireEvent(content, new MouseEvent(type, { bubbles: true, clientX: x, clientY: 10 }));
    pointer('pointerdown', 200);
    pointer('pointermove', 190);
    pointer('pointermove', 100);
    await vi.waitFor(() => expect(Number(strip.style.opacity)).toBe(1));
    pointer('pointerup', 100);
  });
});
