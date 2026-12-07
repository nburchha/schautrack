import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, FileUp, KeyRound } from 'lucide-react';
import { exportData, importData } from '@/api/settings';
import { ApiError } from '@/api/client';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { ButtonRow, InsetGroupedList, ListSection, NavigationRow } from '@/components/ui/List';
import { useSettingsData } from '@/hooks/useSettingsData';
import { useToastStore } from '@/stores/toastStore';

/**
 * Data: export everything, import a backup, and the API tokens.
 *
 * Import replaces every entry. Step-up has a grace window, so re-authenticating
 * alone would let someone who just proved themselves for an unrelated setting
 * wipe their history with one mis-tap; the alert asks independently of that.
 */
export default function DataPage() {
  const { t } = useTranslation('settings');
  const addToast = useToastStore((s) => s.addToast);
  const { refresh } = useSettingsData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  const doExport = async () => {
    setExporting(true);
    try {
      await exportData();
    } catch {
      // A cancelled step-up lands here as a 403; nothing to report.
    }
    setExporting(false);
  };

  const doImport = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const res = await importData(file);
      if (res.ok) {
        addToast('success', res.message || t('data.importSuccess'));
        refresh();
      } else {
        addToast('error', res.error || t('data.importFailed'));
      }
    } catch (err) {
      addToast('error', err instanceof ApiError ? err.message : t('data.importFailed'));
    }
    setImporting(false);
    if (fileRef.current) fileRef.current.value = '';
    setFileName(null);
  };

  return (
    <InsetGroupedList data-testid="data-page">
      <ListSection header={t('data.exportLabel')} footer={t('data.exportDescription')}>
        <ButtonRow icon={Download} iconColor="tint" title={t('data.exportButton')} onClick={() => void doExport()} loading={exporting} data-testid="data-export" />
      </ListSection>

      <ListSection header={t('data.importLabel')} footer={t('data.importDescription')}>
        {/* The input stays in the DOM so e2e can set its files; the rows drive it. */}
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          data-testid="data-import-file"
          onChange={() => setFileName(fileRef.current?.files?.[0]?.name ?? null)}
        />
        <ButtonRow icon={FileUp} iconColor="orange" title={fileName ?? t('data.chooseFile')} onClick={() => fileRef.current?.click()} data-testid="data-choose-file" />
        <ButtonRow title={t('data.importButton')} tone="label" onClick={() => setConfirmOpen(true)} disabled={!fileName} loading={importing} data-testid="data-import" />
      </ListSection>

      <ListSection>
        <NavigationRow to="/settings/api-tokens" icon={KeyRound} iconColor="purple" title={t('apiTokens.heading')} data-testid="settings-row-api-tokens" />
      </ListSection>

      <AlertDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('confirmImport.title')}
        message={<>{t('confirmImport.descriptionPrefix')}{fileName ? ` ${fileName} ` : ' '}{t('confirmImport.descriptionSuffix')}</>}
        actions={[
          { label: t('confirmImport.cancel'), style: 'cancel' },
          { label: t('confirmImport.replaceAll'), style: 'destructive', testId: 'data-import-confirm', onClick: doImport },
        ]}
      />
    </InsetGroupedList>
  );
}
