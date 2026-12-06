import { useTranslation } from 'react-i18next';
import { CheckRow, InsetGroupedList, ListSection } from '@/components/ui/List';
import { useAuthStore } from '@/stores/authStore';
import i18n, { SUPPORTED_LANGUAGES } from '@/i18n';
import { usePreferences } from './usePreferences';

/** Language: Automatic (the browser's) or one of the supported languages. */
export default function LanguagePage() {
  const { t } = useTranslation('settings');
  const language = useAuthStore((s) => s.user?.language) ?? '';
  const save = usePreferences();

  const choose = (code: string) => {
    if (code === '') {
      localStorage.removeItem('i18nextLng'); // let the browser decide again
      void i18n.changeLanguage((navigator.language || 'en').split('-')[0]);
    } else {
      void i18n.changeLanguage(code);
    }
    void save({ language: code });
  };

  return (
    <InsetGroupedList data-testid="language-page">
      <ListSection>
        <CheckRow title={t('i18n.automatic')} selected={language === ''} onSelect={() => choose('')} data-testid="language-auto" />
        {SUPPORTED_LANGUAGES.map((l) => (
          <CheckRow key={l.code} title={l.endonym} selected={language === l.code} onSelect={() => choose(l.code)} data-testid={`language-${l.code}`} />
        ))}
      </ListSection>
    </InsetGroupedList>
  );
}
