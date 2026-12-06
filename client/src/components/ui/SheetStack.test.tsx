import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SheetStack } from './SheetStack';

describe('SheetStack', () => {
  it('shows only the root when nothing is pushed', () => {
    render(<SheetStack root={<p>root</p>} pages={[]} />);
    expect(screen.getByText('root')).toBeVisible();
    expect(screen.queryByTestId('sheet-page')).toBeNull();
  });

  it('hides the root, keeps it mounted, and shows the top page', () => {
    const { rerender } = render(<SheetStack root={<input aria-label="search" defaultValue="oat" />} pages={[]} />);
    rerender(<SheetStack root={<input aria-label="search" defaultValue="oat" />} pages={[{ key: 'a', node: <p>grams</p> }]} />);
    expect(screen.getByText('grams')).toBeVisible();
    // Still mounted (so its state survives), but not reachable.
    const root = screen.getByLabelText('search', { selector: 'input' });
    expect(root.closest('[hidden]')).not.toBeNull();
    expect(root.closest('[inert]')).not.toBeNull();
  });

  it('makes every page but the top inert', () => {
    render(<SheetStack root={<p>root</p>} pages={[{ key: 'a', node: <p>first</p> }, { key: 'b', node: <p>second</p> }]} />);
    expect(screen.getByText('second')).toBeVisible();
    expect(screen.getByText('first').closest('[inert]')).not.toBeNull();
    expect(screen.getByText('second').closest('[inert]')).toBeNull();
  });
});
