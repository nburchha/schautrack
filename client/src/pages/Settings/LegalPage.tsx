import { useTranslation } from 'react-i18next';
import { Hand, ScrollText } from 'lucide-react';
import { InsetGroupedList, ListSection, NavigationRow } from '@/components/ui/List';

/** Imprint, privacy and terms. The pages themselves are public (the guest shell); this is the way to them from inside the app. */
export default function LegalPage() {
  const { t } = useTranslation('common');
  return (
    <InsetGroupedList data-testid="legal-page">
      <ListSection>
        <NavigationRow to="/imprint" icon={ScrollText} iconColor="gray" title={t('footer.imprint')} data-testid="settings-row-imprint" />
        <NavigationRow to="/privacy" icon={Hand} iconColor="gray" title={t('footer.privacy')} data-testid="settings-row-privacy" />
        <NavigationRow to="/terms" icon={ScrollText} iconColor="gray" title={t('footer.terms')} data-testid="settings-row-terms" />
      </ListSection>
    </InsetGroupedList>
  );
}
