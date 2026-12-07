import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Users } from 'lucide-react';
import { removeLink, setLinkShares, updateLinkLabel } from '@/api/links';
import { Page } from '@/components/shell/Page';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { CommitFieldRow, DestructiveRow, InsetGroupedList, ListSection, ToggleRow } from '@/components/ui/List';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { useSettingsData } from '@/hooks/useSettingsData';
import { useToastStore } from '@/stores/toastStore';
import type { AcceptedLink, LinkShares } from '@/types';

const CATEGORIES: (keyof LinkShares)[] = ['nutrition', 'weight', 'todos', 'notes', 'savedfoods'];

/**
 * What one linked person is to you: the name you give them, which of your
 * categories they can read, and a way to end the link. What they share with you
 * is theirs to decide, on their side.
 */
export default function PersonSharing() {
  const { linkId } = useParams();
  const id = Number(linkId);
  const { t } = useTranslation('settings');
  const { data, refresh } = useSettingsData();
  const link = data?.acceptedLinks.find((l) => l.linkId === id);
  const back = `/settings/linked/${id}`;

  if (!data) return <Page title={t('linked.sharing.title')} backTo={back}><PageSkeleton /></Page>;
  if (!link) {
    return (
      <Page title={t('linked.sharing.title')} backTo="/settings/linked">
        <EmptyState icon={Users} title={t('linked.notFound')} data-testid="person-not-found" />
      </Page>
    );
  }
  // Keyed on the saved shares so the optimistic copy resets when the server's changes.
  return <SharingBody key={`${link.linkId}:${JSON.stringify(link.shares)}`} link={link} onChanged={refresh} />;
}

function SharingBody({ link, onChanged }: { link: AcceptedLink; onChanged: () => void }) {
  const { t } = useTranslation('settings');
  const addToast = useToastStore((s) => s.addToast);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [shares, setShares] = useState<LinkShares>(link.shares);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const name = link.label || link.email;

  const saveLabel = async (label: string) => {
    try {
      await updateLinkLabel(link.linkId, label.trim());
      onChanged();
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('link.labelUpdateFailed'));
    }
  };

  const toggle = async (key: keyof LinkShares, value: boolean) => {
    const previous = shares;
    setShares({ ...shares, [key]: value }); // optimistic
    try {
      const res = await setLinkShares(link.linkId, { ...shares, [key]: value });
      setShares(res.shares);
      onChanged();
    } catch (err) {
      setShares(previous);
      addToast('error', err instanceof Error ? err.message : t('link.share.updateFailed'));
    }
  };

  const remove = async () => {
    try {
      await removeLink(link.linkId);
      onChanged();
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      // Two layers (the person, then this page) sit above the list and the person is gone now; replace rather than step back one.
      navigate('/settings/linked', { replace: true });
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('link.removeFailed'));
    }
  };

  return (
    <Page title={t('linked.sharing.title')} backTo={`/settings/linked/${link.linkId}`} data-testid="person-sharing">
      <InsetGroupedList>
        <ListSection footer={link.email}>
          <CommitFieldRow
            label={t('linked.sharing.label')}
            value={link.label ?? ''}
            placeholder={link.email}
            maxLength={40}
            onSave={saveLabel}
            data-testid="link-label-input"
          />
        </ListSection>

        <ListSection header={t('linked.sharing.intro', { label: name })} footer={t('link.share.readOnlyNote')}>
          {CATEGORIES.map((key) => (
            <ToggleRow
              key={key}
              title={t(`link.share.${key}`)}
              checked={shares[key]}
              onCheckedChange={(v) => void toggle(key, v)}
              data-testid={`share-toggle-${key}`}
            />
          ))}
        </ListSection>

        <ListSection>
          <DestructiveRow title={t('linked.sharing.remove')} onClick={() => setConfirmRemove(true)} data-testid="link-remove" />
        </ListSection>
      </InsetGroupedList>

      <AlertDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={t('linked.sharing.removeTitle', { label: name })}
        message={t('linked.sharing.removeBody')}
        actions={[
          { label: t('link.cancel'), style: 'cancel' },
          { label: t('link.remove'), style: 'destructive', testId: 'link-remove-confirm', onClick: remove },
        ]}
      />
    </Page>
  );
}
