import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { Inbox } from 'lucide-react';
import { Switch } from './Switch';
import { AlertDialog } from './AlertDialog';
import { ActionSheet } from './ActionSheet';
import { Badge } from './Badge';
import { EmptyState } from './EmptyState';
import { SearchField } from './SearchField';
import { CheckRow, ButtonRow, DestructiveRow, InsetGroupedList, ListSection, NavigationRow, ToggleRow, ValueRow } from './List';

describe('Switch', () => {
  it('is a switch that reports the toggled value', async () => {
    const onChange = vi.fn();
    render(<Switch checked={false} onCheckedChange={onChange} aria-label="Notes" />);
    const sw = screen.getByRole('switch', { name: 'Notes' });
    expect(sw).toHaveAttribute('aria-checked', 'false');
    await userEvent.click(sw);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('does nothing when disabled', async () => {
    const onChange = vi.fn();
    render(<Switch checked disabled onCheckedChange={onChange} aria-label="Notes" />);
    await userEvent.click(screen.getByRole('switch'));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('List rows', () => {
  function Where() {
    return <div data-testid="where">{useLocation().pathname}</div>;
  }

  it('a NavigationRow is a link that pushes and records its parent', async () => {
    render(
      <MemoryRouter initialEntries={['/settings']}>
        <InsetGroupedList>
          <NavigationRow to="/settings/account" title="Account" value="me@example.com" />
        </InsetGroupedList>
        <Where />
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: /Account/ });
    expect(link).toHaveAttribute('href', '/settings/account');
    await userEvent.click(link);
    expect(screen.getByTestId('where')).toHaveTextContent('/settings/account');
  });

  it('a ToggleRow names its switch after the row', async () => {
    function Harness() {
      const [on, setOn] = useState(false);
      return <ToggleRow title="Daily notes" checked={on} onCheckedChange={setOn} />;
    }
    render(<Harness />);
    const sw = screen.getByRole('switch', { name: /Daily notes/ });
    await userEvent.click(sw);
    expect(sw).toHaveAttribute('aria-checked', 'true');
  });

  it('ButtonRow and DestructiveRow fire once and respect disabled', async () => {
    const run = vi.fn();
    const del = vi.fn();
    render(
      <>
        <ButtonRow title="Replay tour" onClick={run} />
        <DestructiveRow title="Delete account" onClick={del} disabled />
      </>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Replay tour' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    expect(run).toHaveBeenCalledTimes(1);
    expect(del).not.toHaveBeenCalled();
  });

  it('CheckRow is a radio whose checkmark follows `selected`', async () => {
    const onSelect = vi.fn();
    render(<CheckRow title="Deutsch" selected onSelect={onSelect} />);
    const radio = screen.getByRole('radio', { name: 'Deutsch' });
    expect(radio).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(radio);
    expect(onSelect).toHaveBeenCalled();
  });

  it('ValueRow shows label and value; a section renders header and footer', () => {
    render(
      <ListSection header="Units" footer="Applies everywhere">
        <ValueRow title="Weight" value="kg" />
      </ListSection>,
    );
    expect(screen.getByText('Units')).toBeInTheDocument();
    expect(screen.getByText('Applies everywhere')).toBeInTheDocument();
    expect(screen.getByText('kg')).toBeInTheDocument();
  });
});

describe('AlertDialog', () => {
  it('is an alertdialog; an action runs and closes it', async () => {
    const onOpenChange = vi.fn();
    const onDelete = vi.fn();
    render(
      <AlertDialog
        open
        onOpenChange={onOpenChange}
        title="Delete entry?"
        message="This cannot be undone."
        actions={[
          { label: 'Cancel', style: 'cancel' },
          { label: 'Delete', style: 'destructive', onClick: onDelete, testId: 'confirm' },
        ]}
      />,
    );
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByText('This cannot be undone.')).toBeInTheDocument();
    await userEvent.click(screen.getByTestId('confirm'));
    expect(onDelete).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('Cancel closes without running anything else', async () => {
    const onOpenChange = vi.fn();
    const onDelete = vi.fn();
    render(
      <AlertDialog
        open
        onOpenChange={onOpenChange}
        title="Delete?"
        actions={[{ label: 'Cancel', style: 'cancel' }, { label: 'Delete', onClick: onDelete }]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onDelete).not.toHaveBeenCalled();
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});

describe('ActionSheet', () => {
  it('lists its actions and adds a Cancel of its own', async () => {
    const onEdit = vi.fn();
    render(<ActionSheet open onOpenChange={() => undefined} title="Entry" actions={[{ label: 'Edit', onClick: onEdit }]} />);
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });
});

describe('EmptyState and Badge', () => {
  it('EmptyState shows title, description and action', () => {
    render(<EmptyState icon={Inbox} title="Nothing yet" description="Add your first entry." action={<button>Add</button>} />);
    expect(screen.getByRole('heading', { name: 'Nothing yet' })).toBeInTheDocument();
    expect(screen.getByText('Add your first entry.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });

  it('Badge renders its count, or only a dot', () => {
    const { rerender } = render(<Badge data-testid="b">3</Badge>);
    expect(screen.getByTestId('b')).toHaveTextContent('3');
    rerender(<Badge dot data-testid="b" />);
    expect(screen.getByTestId('b')).toBeEmptyDOMElement();
  });
});

describe('SearchField', () => {
  it('reports typing, and a clear button empties it and keeps focus', async () => {
    function Harness() {
      const [q, setQ] = useState('');
      return <SearchField value={q} onValueChange={setQ} aria-label="Search foods" />;
    }
    render(<Harness />);
    const input = screen.getByRole('searchbox', { name: 'Search foods' });
    expect(screen.queryByRole('button', { name: /clear/i })).toBeNull();
    await userEvent.type(input, 'oat');
    expect(input).toHaveValue('oat');
    await userEvent.click(screen.getByRole('button', { name: /clear/i }));
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
  });
});
