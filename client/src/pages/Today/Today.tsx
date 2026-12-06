import { useTranslation } from 'react-i18next';
import { Page } from '@/components/shell/Page';
import Dashboard from '@/pages/Dashboard/Dashboard';

/** The Today tab root. (Rebuilt in the next step of the rework; for now it frames the existing dashboard.) */
export default function Today() {
  const { t } = useTranslation('common');
  return (
    <Page largeTitle={t('nav.today')}>
      <Dashboard />
    </Page>
  );
}
