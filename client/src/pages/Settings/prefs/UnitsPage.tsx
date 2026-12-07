import { useTranslation } from 'react-i18next';
import { CheckRow, InsetGroupedList, ListSection } from '@/components/ui/List';
import { useAuthStore } from '@/stores/authStore';
import { usePreferences } from './usePreferences';

/** Weight unit: kilograms or pounds. */
export default function UnitsPage() {
  const { t } = useTranslation('settings');
  const unit = useAuthStore((s) => s.user?.weightUnit);
  const save = usePreferences();
  return (
    <InsetGroupedList data-testid="units-page">
      <ListSection header={t('preferences.weightUnit.label')}>
        <CheckRow title={t('preferences.weightUnit.kg')} selected={unit === 'kg'} onSelect={() => void save({ weight_unit: 'kg' })} data-testid="unit-kg" />
        <CheckRow title={t('preferences.weightUnit.lb')} selected={unit === 'lb'} onSelect={() => void save({ weight_unit: 'lb' })} data-testid="unit-lb" />
      </ListSection>
    </InsetGroupedList>
  );
}
