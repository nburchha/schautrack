import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import LegacyRedirect from '@/components/shell/LegacyRedirect';
import { LEGACY_REDIRECTS } from '@/components/shell/legacyRoutes';

function Where() {
  const { pathname, search, hash } = useLocation();
  return <div data-testid="where">{pathname + search + hash}</div>;
}

// What each retired URL becomes, including the query string it arrived with.
const CASES: [from: string, to: string][] = [
  ['/dashboard', '/today'],
  ['/dashboard?add=1', '/today?add=1'],
  ['/entries/7', '/today/entries/7'],
  ['/entries/7/add', '/today/entries/7/add'],
  ['/entries/7?user=42', '/today/entries/7?user=42'],
  ['/plan', '/trends/goal'],
  ['/account', '/settings/account'],
  ['/admin', '/settings/admin'],
  ['/delete', '/settings/delete-account'],
];

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        {LEGACY_REDIRECTS.map(([from, to]) => (
          <Route key={from} path={from} element={<LegacyRedirect to={to} />} />
        ))}
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('retired URLs', () => {
  it('has a case for every row of the table', () => {
    const covered = new Set(CASES.map(([from]) => from.split('?')[0].replace(/\/\d+.*/, '')));
    for (const [from] of LEGACY_REDIRECTS) expect(covered.has(from.replace(/\/:.*/, ''))).toBe(true);
  });

  it.each(CASES)('%s → %s', (from, to) => {
    renderAt(from);
    expect(screen.getByTestId('where')).toHaveTextContent(to);
  });
});
