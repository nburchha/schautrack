import { useTranslation } from 'react-i18next';
import { Page } from '@/components/shell/Page';
import Plan from '@/pages/Plan/Plan';

/** The Trends tab root. (Charts arrive in a later step of the rework; for now it frames the planner.) */
export default function Trends() {
  const { t } = useTranslation('common');
  return (
    <Page largeTitle={t('nav.trends')}>
      <Plan />
    </Page>
  );
}
