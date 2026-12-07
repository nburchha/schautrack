import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { onDemand } from './onDemand';

function Probe({ open }: { open: boolean }) {
  return <div data-testid="probe">{open ? 'open' : 'closed'}</div>;
}

describe('onDemand', () => {
  it('does not load the chunk until it is first opened, then keeps it mounted', async () => {
    const factory = vi.fn(() => Promise.resolve({ default: Probe }));
    const Sheet = onDemand(factory);

    const { rerender } = render(<Sheet open={false} />);
    expect(factory).not.toHaveBeenCalled();
    expect(screen.queryByTestId('probe')).toBeNull();

    rerender(<Sheet open />);
    expect(await screen.findByTestId('probe')).toHaveTextContent('open');
    expect(factory).toHaveBeenCalledTimes(1);

    rerender(<Sheet open={false} />);
    expect(screen.getByTestId('probe')).toHaveTextContent('closed');
  });
});
