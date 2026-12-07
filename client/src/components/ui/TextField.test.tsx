import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TextField } from './TextField';

describe('TextField ids', () => {
  it('derives the id from the label, so #password and #confirm-password stay addressable', () => {
    render(
      <>
        <TextField label="Password" />
        <TextField label="Confirm Password" />
      </>,
    );
    expect(screen.getByLabelText('Password')).toHaveAttribute('id', 'password');
    expect(screen.getByLabelText('Confirm Password')).toHaveAttribute('id', 'confirm-password');
  });

  it('prefers an explicit id and generates one when the label has no usable characters', () => {
    render(
      <>
        <TextField label="Name" id="custom" />
        <TextField label="!!!" />
      </>,
    );
    expect(screen.getByLabelText('Name')).toHaveAttribute('id', 'custom');
    expect(screen.getByLabelText('!!!').id).toMatch(/^tf-/);
  });
});
