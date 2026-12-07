import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { InsetGroupedList, ListSection, ToggleRow } from '@/components/ui/List';
import { getReduceTransparency, setReduceTransparency } from '@/lib/transparency';

/** Display: the one appearance choice that is ours (light/dark follow the device). */
export default function DisplayPage() {
  const { t } = useTranslation('settings');
  const [reduced, setReduced] = useState(getReduceTransparency);
  return (
    <InsetGroupedList data-testid="display-page">
      <ListSection footer={t('display.reduceTransparencyHint')}>
        <ToggleRow
          title={t('display.reduceTransparency')}
          checked={reduced}
          onCheckedChange={(v) => { setReduced(v); setReduceTransparency(v); }}
          data-testid="reduce-transparency"
        />
      </ListSection>
    </InsetGroupedList>
  );
}
