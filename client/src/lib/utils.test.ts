import { describe, expect, it } from 'vitest';
import { cn } from './utils';

describe('cn', () => {
  it('keeps a text style and a text color side by side', () => {
    expect(cn('text-footnote', 'text-label-2')).toBe('text-footnote text-label-2');
  });

  it('lets a later text style replace an earlier one', () => {
    expect(cn('text-body', 'text-footnote')).toBe('text-footnote');
  });

  it('still merges ordinary conflicts', () => {
    expect(cn('px-2', 'px-4')).toBe('px-4');
  });
});
