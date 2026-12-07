import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckRow, InsetGroupedList, ListSection } from '@/components/ui/List';
import { SearchField } from '@/components/ui/SearchField';
import { useAuthStore } from '@/stores/authStore';
import WithSettings from '../WithSettings';
import { usePreferences } from './usePreferences';
import { filterTimezones } from './timezones';

/** Time zone: a searchable checkmark list; the current zone is pinned on top. */
export default function TimeZonePage() {
  const { t } = useTranslation('settings');
  const current = useAuthStore((s) => s.user?.timezone);
  const save = usePreferences();
  const [query, setQuery] = useState('');
  return (
    <WithSettings>
      {(data) => <Zones zones={data.timezones} current={current} query={query} setQuery={setQuery} onPick={(tz) => void save({ timezone: tz })} label={t('timezone.search')} empty={t('timezone.empty')} />}
    </WithSettings>
  );
}

function Zones({ zones, current, query, setQuery, onPick, label, empty }: {
  zones: string[]; current?: string; query: string; setQuery: (q: string) => void; onPick: (tz: string) => void; label: string; empty: string;
}) {
  const shown = useMemo(() => filterTimezones(zones, query), [zones, query]);
  return (
    <InsetGroupedList data-testid="timezone-page">
      <SearchField value={query} onValueChange={setQuery} placeholder={label} aria-label={label} data-testid="timezone-search" />
      <ListSection>
        {shown.length === 0 ? (
          <p className="px-4 py-3 text-subheadline text-label-2">{empty}</p>
        ) : (
          shown.map((tz) => <CheckRow key={tz} title={tz} selected={tz === current} onSelect={() => onPick(tz)} data-testid={`timezone-${tz}`} />)
        )}
      </ListSection>
    </InsetGroupedList>
  );
}
