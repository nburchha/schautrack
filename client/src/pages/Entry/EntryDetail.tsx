import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Bookmark } from 'lucide-react';
import { useRequireAuth } from '@/hooks/useAuth';
import { useDashboardConfig } from '@/hooks/useDashboardConfig';
import { useDeleteEntry } from '@/hooks/useDeleteEntry';
import { ApiError } from '@/api/client';
import { deleteComponent, getEntry, setEatenAt, updateComponentGrams, updateEntry, type EntryDetailResponse } from '@/api/entries';
import { saveEntryAsFood } from '@/api/savedFoods';
import { MACRO_FIELD, kcalShares } from '@/lib/components';
import { MACRO_LABELS, type MacroKey } from '@/lib/macros';
import { formatDate } from '@/lib/format';
import { localTimeOf, toEatenAt } from '@/lib/eatenAt';
import { useToastStore } from '@/stores/toastStore';
import { Page } from '@/components/shell/Page';
import { useStackBack } from '@/components/shell/useStackBack';
import { ActionSheet } from '@/components/ui/ActionSheet';
import { ButtonRow, DestructiveRow, ListSection, NavigationRow, TextFieldRow, ValueRow } from '@/components/ui/List';
import { QueryError } from '@/components/ui/QueryError';
import { PageSkeleton } from '@/components/ui/Skeleton';
import ComponentRow from './ComponentRow';
import EntrySummary from './EntrySummary';
import type { Entry } from '@/types';

/** A text row that saves when it loses focus, and only when its value changed. */
function FieldRow({ label, value, onSave, disabled, inputMode, type, testId, placeholder, trailing }: {
  label: string;
  value: string;
  onSave: (next: string) => void | Promise<void>;
  disabled?: boolean;
  inputMode?: 'tel' | 'numeric' | 'decimal' | 'text';
  type?: string;
  testId?: string;
  placeholder?: string;
  trailing?: React.ReactNode;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const next = draft;
    setDraft(null);
    if (next != null && next !== value) void onSave(next);
  };
  return (
    <TextFieldRow
      label={label}
      type={type}
      inputMode={inputMode}
      placeholder={placeholder}
      value={draft ?? value}
      disabled={disabled}
      data-testid={testId}
      trailing={trailing}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
    />
  );
}

/**
 * One entry: its totals, name and time, its components (or, for a direct entry,
 * its typed totals), and what you can do with it. A linked person's entry opens
 * the same page read-only, with "Shared by {label}".
 */
export default function EntryDetail({ viewUserId: viewUserIdProp, backTo = '/today' }: { viewUserId?: number; backTo?: string }) {
  const { t } = useTranslation('dashboard');
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const { user, isLoading: authLoading } = useRequireAuth();
  const config = useDashboardConfig();
  const deleteWithUndo = useDeleteEntry();
  const back = useStackBack(backTo);
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const entryId = Number(id);
  // ?user= is what old links carry when the entry belongs to a linked account.
  const rawUser = viewUserIdProp ?? Number(searchParams.get('user'));
  const viewUserId = Number.isInteger(rawUser) && rawUser > 0 && rawUser !== user?.id ? rawUser : undefined;
  const canEdit = viewUserId === undefined;
  const queryKey = ['entry', entryId, viewUserId ?? null];

  const { data, isLoading, isError, error, isFetching, refetch } = useQuery({
    queryKey,
    queryFn: () => getEntry(entryId, viewUserId),
    enabled: !!user && Number.isInteger(entryId) && entryId > 0,
    // A missing or foreign entry will not appear on retry.
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 2,
  });

  const refreshDays = () => {
    // The SSE echo only reaches this tab when the write hit the instance holding
    // its stream, so refresh the day views locally too.
    for (const k of ['dashboard', 'day-entries', 'overview']) void queryClient.invalidateQueries({ queryKey: [k] });
  };
  const afterWrite = (res: EntryDetailResponse) => {
    queryClient.setQueryData(queryKey, res);
    refreshDays();
  };
  const run = async (action: () => Promise<EntryDetailResponse>, failure: string) => {
    setBusy(true);
    try {
      afterWrite(await action());
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : failure);
    }
    setBusy(false);
  };
  const patch = async (body: Record<string, unknown>, failure: string) => {
    setBusy(true);
    try {
      await updateEntry(entryId, body);
      await queryClient.invalidateQueries({ queryKey });
      refreshDays();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : failure);
    }
    setBusy(false);
  };

  const sharedBy = viewUserId ? config.data?.sharedViews.find((v) => v.userId === viewUserId)?.label : undefined;

  if (isError && error instanceof ApiError && error.status === 404) {
    return <Page title={t('meal.untitled')} backTo={backTo}><p className="py-8 text-center text-subheadline text-label-2">{t('meal.notFound')}</p></Page>;
  }
  if (isError && !data) {
    return <Page title={t('meal.untitled')} backTo={backTo}><QueryError error={error} onRetry={() => refetch()} retrying={isFetching} /></Page>;
  }
  if (authLoading || isLoading || !data) {
    return <Page title={t('meal.untitled')} backTo={backTo}><PageSkeleton /></Page>;
  }

  const { entry, caloriesEnabled, enabledMacros } = data;
  const components = entry.components;
  const shares = kcalShares(components);
  const direct = components.length === 0;
  const tz = user?.timezone;
  const asEntry: Entry = {
    id: entry.id, date: entry.date, time: entry.local_time, amount: entry.calories, name: entry.name, macros: null,
    componentCount: components.length,
  };
  const autoCalc = config.data?.autoCalcCalories ?? false;
  const field = (m: MacroKey) => entry.macros[MACRO_FIELD[m]];

  return (
    <Page largeTitle={entry.name || t('meal.untitled')} titleTestId="meal-title" backTo={backTo} data-testid="entry-detail">
      <div className="flex flex-col gap-6 pb-8">
        <p className="-mt-2 px-1 text-subheadline text-label-2">
          <span className="tabular-nums">{formatDate(`${entry.date}T00:00:00`, undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
          {!canEdit && (
            <>
              {' · '}<span className="tabular-nums">{entry.local_time}</span>
              {sharedBy && <>{' · '}{t('meal.sharedBy', { label: sharedBy })}</>}
            </>
          )}
        </p>

        <EntrySummary entry={entry} caloriesEnabled={caloriesEnabled} />

        {canEdit && (
          <ListSection data-testid="entry-fields">
            <FieldRow
              label={t('meal.nameLabel')}
              value={entry.name ?? ''}
              placeholder={t('entries.foodNamePlaceholder')}
              disabled={busy}
              testId="meal-name-input"
              onSave={(name) => patch({ name }, t('entries.toastUpdateFailed'))}
            />
            <FieldRow
              label={t('meal.timeLabel')}
              type="time"
              value={localTimeOf(entry.eaten_at, tz)}
              disabled={busy}
              testId="meal-time-input"
              onSave={(time) => time
                ? (async () => {
                    setBusy(true);
                    try {
                      await setEatenAt(entry.id, toEatenAt(entry.date, time, tz));
                      await queryClient.invalidateQueries({ queryKey });
                      refreshDays();
                    } catch (err) {
                      addToast('error', err instanceof Error ? err.message : t('meal.toastTimeFailed'));
                    }
                    setBusy(false);
                  })()
                : undefined}
            />
            {direct && caloriesEnabled && (
              <FieldRow
                label={t('entries.caloriesLabel')}
                inputMode="tel"
                value={entry.calories ? String(entry.calories) : ''}
                disabled={busy || autoCalc}
                testId="entry-amount-input"
                trailing={<span className="text-body text-label-2">kcal</span>}
                onSave={(v) => patch({ amount: !v || v === '0' ? null : v }, t('entries.toastUpdateFailed'))}
              />
            )}
            {direct && enabledMacros.map((key) => (
              <FieldRow
                key={key}
                label={MACRO_LABELS[key as MacroKey]?.label || key}
                inputMode="numeric"
                value={field(key as MacroKey) != null ? String(field(key as MacroKey)) : ''}
                disabled={busy}
                testId={`entry-${key}-input`}
                trailing={<span className="text-body text-label-2">g</span>}
                onSave={(v) => patch({ [`${key}_g`]: !v || v === '0' ? null : v }, t('entries.toastUpdateFailed'))}
              />
            ))}
          </ListSection>
        )}

        {!direct || canEdit ? (
          <ListSection
            header={<span>{t('meal.components.title')}{components.length > 0 && <span className="ml-1.5 normal-case">({components.length})</span>}</span>}
            footer={canEdit && components.length === 1 ? t('meal.lastComponentHint') : undefined}
          >
            {direct ? (
              <div className="px-4 py-4 text-center" data-testid="meal-direct">
                <p className="text-body font-semibold">{t('meal.direct.title')}</p>
                <p className="mt-1 text-subheadline text-label-2">{t('meal.direct.body')}</p>
              </div>
            ) : (
              components.map((c, i) => (
                <ComponentRow
                  key={c.id}
                  component={c}
                  share={shares[i] ?? 0}
                  canEdit={canEdit}
                  busy={busy}
                  onChangeGrams={(grams) => run(() => updateComponentGrams(entry.id, c.id, grams), t('meal.toastUpdateFailed'))}
                  onRemove={() => setRemoving(c.id)}
                />
              ))
            )}
            {canEdit && <NavigationRow to={`/today/entries/${entry.id}/add`} title={t('meal.components.add')} data-testid="meal-add-component" />}
          </ListSection>
        ) : (
          direct && !canEdit && <ValueRow title={t('meal.direct.title')} subtitle={t('meal.direct.body')} data-testid="meal-direct" />
        )}

        {canEdit && (
          <ListSection>
            {entry.name && (
              <ButtonRow
                icon={Bookmark}
                title={t('entries.saveAsQuickAddLabel')}
                disabled={busy}
                onClick={async () => {
                  try {
                    await saveEntryAsFood(entry.id);
                    void queryClient.invalidateQueries({ queryKey: ['savedFoods'] });
                    addToast('success', t('entries.toastSavedAsQuickAdd', { name: entry.name ?? '' }));
                  } catch (err) {
                    addToast('error', err instanceof Error ? err.message : t('entries.toastSaveFailed'));
                  }
                }}
              />
            )}
            <DestructiveRow title={t('meal.deleteEntry')} onClick={() => setConfirmDelete(true)} data-testid="meal-delete" />
          </ListSection>
        )}
      </div>

      <ActionSheet
        open={removing != null}
        onOpenChange={(o) => { if (!o) setRemoving(null); }}
        title={t('meal.components.confirmRemove', { name: components.find((c) => c.id === removing)?.name ?? '' })}
        actions={[{
          label: t('meal.components.confirmRemoveAction'),
          style: 'destructive',
          testId: 'meal-component-remove-confirm',
          onClick: () => (removing != null ? run(() => deleteComponent(entry.id, removing), t('meal.toastDeleteFailed')) : undefined),
        }]}
      />
      <ActionSheet
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t('meal.deleteConfirm')}
        actions={[{
          label: t('meal.deleteEntry'),
          style: 'destructive',
          testId: 'meal-delete-confirm',
          onClick: async () => { if (await deleteWithUndo(asEntry)) back(); },
        }]}
      />
    </Page>
  );
}
