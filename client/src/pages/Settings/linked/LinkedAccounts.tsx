import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Users } from 'lucide-react';
import { removeLink, requestLink, respondToLink } from '@/api/links';
import { Button } from '@/components/ui/Button';
import { ButtonRow, InsetGroupedList, ListSection, NavigationRow, TextFieldRow } from '@/components/ui/List';
import { useToastStore } from '@/stores/toastStore';
import { useQueryClient } from '@tanstack/react-query';
import WithSettings from '../WithSettings';
import type { LinkRequest } from '@/types';

/** A pending request: who, and what you can do with it. */
function RequestRow({ request, children }: { request: LinkRequest; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[52px] items-center gap-2 px-4 py-2" data-testid="link-request">
      <span className="min-w-0 flex-1 truncate text-body">{request.email}</span>
      {children}
    </div>
  );
}

/**
 * Linked accounts: the people whose days you can read (and who can read yours,
 * as far as you share), the requests waiting on either side, and a field to
 * ask someone new. Each person opens their own read-only day.
 */
export default function LinkedAccounts() {
  const { t } = useTranslation('settings');
  const addToast = useToastStore((s) => s.addToast);
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);

  return (
    <WithSettings>
      {(data, refresh) => {
        // The Add sheet's quick adds and the person views depend on who is linked.
        const changed = () => {
          refresh();
          void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        };
        const respond = async (id: number, action: 'accept' | 'decline') => {
          try {
            await respondToLink(id, action);
            changed();
          } catch (err) {
            addToast('error', err instanceof Error ? err.message : t('link.respondFailed'));
          }
        };
        const cancel = async (id: number) => {
          try {
            await removeLink(id);
            changed();
          } catch (err) {
            addToast('error', err instanceof Error ? err.message : t('link.removeFailed'));
          }
        };
        const send = async () => {
          if (!email.trim() || sending) return;
          setSending(true);
          try {
            await requestLink(email);
            setEmail('');
            changed();
          } catch (err) {
            addToast('error', err instanceof Error ? err.message : t('link.requestFailed'));
          }
          setSending(false);
        };
        const nobody = data.acceptedLinks.length === 0 && data.incomingRequests.length === 0 && data.outgoingRequests.length === 0;

        return (
          <InsetGroupedList data-testid="linked-accounts">
            {data.acceptedLinks.length > 0 && (
              <ListSection header={t('link.linked')}>
                {data.acceptedLinks.map((link) => (
                  <NavigationRow
                    key={link.linkId}
                    to={`/settings/linked/${link.linkId}`}
                    icon={Users}
                    iconColor="teal"
                    title={link.label || link.email}
                    subtitle={link.label ? link.email : undefined}
                    data-testid={`link-open-${link.linkId}`}
                  />
                ))}
              </ListSection>
            )}

            {data.incomingRequests.length > 0 && (
              <ListSection header={t('link.incoming')}>
                {data.incomingRequests.map((req) => (
                  <RequestRow key={req.id} request={req}>
                    <Button size="sm" onClick={() => void respond(req.id, 'accept')}>{t('link.accept')}</Button>
                    <Button size="sm" variant="ghost" onClick={() => void respond(req.id, 'decline')}>{t('link.decline')}</Button>
                  </RequestRow>
                ))}
              </ListSection>
            )}

            {data.outgoingRequests.length > 0 && (
              <ListSection header={t('link.pending')}>
                {data.outgoingRequests.map((req) => (
                  <RequestRow key={req.id} request={req}>
                    <Button size="sm" variant="ghost" onClick={() => void cancel(req.id)}>{t('link.cancel')}</Button>
                  </RequestRow>
                ))}
              </ListSection>
            )}

            {nobody && <p className="px-4 text-subheadline text-label-2" data-testid="linked-empty">{t('linked.empty')}</p>}

            {data.availableSlots > 0 && (
              <div>
                <ListSection header={t('linked.invite')} footer={t('linked.slots', { n: data.availableSlots })}>
                  <TextFieldRow
                    type="email"
                    autoComplete="off"
                    aria-label={t('link.requestLabel')}
                    placeholder={t('link.requestLabel')}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void send(); } }}
                    data-testid="link-email"
                  />
                  <ButtonRow title={t('link.sendRequest')} onClick={() => void send()} loading={sending} disabled={!email.trim()} data-testid="link-send" />
                </ListSection>
              </div>
            )}
          </InsetGroupedList>
        );
      }}
    </WithSettings>
  );
}
