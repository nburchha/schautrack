import { afterEach, describe, expect, it } from 'vitest';
import { getReduceTransparency, initTransparency, setReduceTransparency } from './transparency';

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.transparency;
});

describe('reduce transparency', () => {
  it('is off by default and leaves <html> alone', () => {
    initTransparency();
    expect(getReduceTransparency()).toBe(false);
    expect(document.documentElement.dataset.transparency).toBeUndefined();
  });

  it('sets the attribute and remembers the choice', () => {
    setReduceTransparency(true);
    expect(document.documentElement.dataset.transparency).toBe('reduced');
    expect(getReduceTransparency()).toBe(true);
  });

  it('re-applies a stored choice at startup', () => {
    localStorage.setItem('schautrack.reduceTransparency', '1');
    initTransparency();
    expect(document.documentElement.dataset.transparency).toBe('reduced');
  });

  it('turning it off removes the attribute and the stored value', () => {
    setReduceTransparency(true);
    setReduceTransparency(false);
    expect(document.documentElement.dataset.transparency).toBeUndefined();
    expect(localStorage.getItem('schautrack.reduceTransparency')).toBeNull();
  });
});
