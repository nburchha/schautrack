import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContextMenu } from './ContextMenu';

beforeEach(() => {
  vi.useFakeTimers();
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup(onDelete = vi.fn(), onClick = vi.fn()) {
  render(
    <ContextMenu title="Lunch" actions={[{ label: 'Delete entry', style: 'destructive', testId: 'ctx-delete', onClick: onDelete }]}>
      <button type="button" onClick={onClick}>row</button>
    </ContextMenu>,
  );
  return { onDelete, onClick };
}

describe('ContextMenu', () => {
  it('opens on right-click and runs the action', () => {
    const { onDelete } = setup();
    fireEvent.contextMenu(screen.getByText('row'));
    const del = screen.getByTestId('ctx-delete');
    fireEvent.click(del);
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it('opens after a touch long press and swallows the click that follows', () => {
    const { onClick } = setup();
    const row = screen.getByText('row');
    fireEvent.pointerDown(row, { pointerType: 'touch', clientX: 10, clientY: 10 });
    act(() => { vi.advanceTimersByTime(600); });
    expect(screen.getByTestId('ctx-delete')).toBeInTheDocument();
    fireEvent.pointerUp(row, { pointerType: 'touch' });
    fireEvent.click(row);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('does not open for a short tap or a drag', () => {
    setup();
    const row = screen.getByText('row');
    fireEvent.pointerDown(row, { pointerType: 'touch', clientX: 10, clientY: 10 });
    act(() => { vi.advanceTimersByTime(200); });
    fireEvent.pointerUp(row, { pointerType: 'touch' });
    act(() => { vi.advanceTimersByTime(600); });
    expect(screen.queryByTestId('ctx-delete')).toBeNull();

    fireEvent.pointerDown(row, { pointerType: 'touch', clientX: 10, clientY: 10 });
    fireEvent.pointerMove(row, { pointerType: 'touch', clientX: 40, clientY: 10 });
    act(() => { vi.advanceTimersByTime(600); });
    expect(screen.queryByTestId('ctx-delete')).toBeNull();
  });

  it('ignores a mouse press-and-hold (the mouse has right-click)', () => {
    setup();
    fireEvent.pointerDown(screen.getByText('row'), { pointerType: 'mouse', clientX: 10, clientY: 10 });
    act(() => { vi.advanceTimersByTime(600); });
    expect(screen.queryByTestId('ctx-delete')).toBeNull();
  });
});
