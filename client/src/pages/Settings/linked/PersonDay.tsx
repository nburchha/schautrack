import { useState } from 'react';
import { useParams } from 'react-router';
import { Ellipsis, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Page } from '@/components/shell/Page';
import PushLink from '@/components/shell/PushLink';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { QueryError } from '@/components/ui/QueryError';
import { useDashboardConfig } from '@/hooks/useDashboardConfig';
import { useSettingsData } from '@/hooks/useSettingsData';
import DayView from '@/pages/Today/DayView';
import EntryDetail from '@/pages/Entry/EntryDetail';

export const personPath = (linkId: number | string) => `/settings/linked/${linkId}`;

/** Resolves the route's :linkId to the linked account, from the dashboard config's shared views. */
function usePerson() {
  const { linkId } = useParams();
  const config = useDashboardConfig();
  const id = Number(linkId);
  const person = config.data?.sharedViews.find((v) => !v.isSelf && v.linkId === id);
  return { config, person, linkId: id };
}

function SharingLink({ linkId, label }: { linkId: number; label: string }) {
  return (
    <PushLink to={`${personPath(linkId)}/sharing`} aria-label={label} data-testid="person-sharing-link" className="press-fade grid size-11 place-items-center rounded-full text-tint">
      <Ellipsis aria-hidden="true" className="size-6" strokeWidth={2.25} />
    </PushLink>
  );
}

/**
 * A linked person's day, read-only: the same Today view as your own, limited to
 * what they chose to share, with nothing to add or edit. It replaces the person
 * switcher the old dashboard had.
 */
export default function PersonDay() {
  const { t } = useTranslation('settings');
  const { config, person, linkId } = usePerson();
  const [date, setDate] = useState<string | null>(null);
  // The dashboard config only lists people who share something with you. A link
  // that shares nothing is still a link: it can be renamed, and it can be removed.
  const settings = useSettingsData();
  const link = settings.data?.acceptedLinks.find((l) => l.linkId === linkId);

  if (config.isError && !config.data) return <Page title={t('linked.title')} backTo="/settings/linked"><QueryError error={config.error} onRetry={() => void config.refetch()} /></Page>;
  if (!config.data) return <Page title={t('linked.title')} backTo="/settings/linked"><PageSkeleton /></Page>;
  if (!person && link) {
    return (
      <Page largeTitle={link.label || link.email} backTo="/settings/linked" data-testid="person-day" trailing={<SharingLink linkId={linkId} label={t('linked.sharing.title')} />}>
        <EmptyState icon={Users} title={t('linked.nothingShared', { label: link.label || link.email })} data-testid="person-nothing-shared" />
      </Page>
    );
  }
  if (!person) {
    return (
      <Page title={t('linked.title')} backTo="/settings/linked">
        <EmptyState icon={Users} title={t('linked.notFound')} data-testid="person-not-found" />
      </Page>
    );
  }

  const shared = Object.values(person.shares).some(Boolean);
  const day = date ?? config.data.todayStr;
  return (
    <Page
      largeTitle={person.label}
      backTo="/settings/linked"
      data-testid="person-day"
      trailing={<SharingLink linkId={linkId} label={t('linked.sharing.title')} />}
    >
      {shared ? (
        <DayView
          userId={person.userId}
          date={day}
          onSelectDate={setDate}
          canEdit={false}
          shares={person.shares}
          entryHref={(e) => `${personPath(linkId)}/entries/${e.id}`}
        />
      ) : (
        <EmptyState icon={Users} title={t('linked.nothingShared', { label: person.label })} data-testid="person-nothing-shared" />
      )}
    </Page>
  );
}

/** An entry of a linked person: the entry page, read-only. */
export function PersonEntry() {
  const { person, linkId } = usePerson();
  return <EntryDetail viewUserId={person?.userId} backTo={personPath(linkId)} />;
}
