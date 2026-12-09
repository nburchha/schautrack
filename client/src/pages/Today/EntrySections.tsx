import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { entryQueryOptions } from '@/api/entryQuery';
import type { Entry } from '@/types';
import { DAY_PARTS, groupByDayPart, type DayPart } from '@/lib/dayPart';
import { MACRO_LABELS, type MacroKey } from '@/lib/macros';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDeleteEntry } from '@/hooks/useDeleteEntry';
import { ListSection } from '@/components/ui/List';
import { EmptyState } from '@/components/ui/EmptyState';
import { SwipeToDelete } from '@/components/ui/SwipeToDelete';
import { ContextMenu } from '@/components/ui/ContextMenu';
import PushLink from '@/components/shell/PushLink';

interface Props {
  entries: readonly Entry[];
  enabledMacros: readonly string[];
  caloriesEnabled: boolean;
  /** Own account: rows swipe to delete. A linked account's day is read-only. */
  canEdit: boolean;
  /** Where a row opens; differs for a linked person's entry. */
  entryHref: (entry: Entry) => string;
  /** The linked account whose entries these are (read-only days); undefined for your own. Keys the press-down prefetch. */
  viewUserId?: number;
  /** Shown on an empty day for your own account. */
  onAdd?: () => void;
}

/** "08:12 · P 20 · C 35 · F 9" — the time, then every enabled macro the entry knows. */
export function entryFootnote(entry: Entry, enabledMacros: readonly string[]): string {
  const parts = [entry.time];
  for (const key of enabledMacros) {
    const v = entry.macros?.[key];
    if (v == null) continue;
    parts.push(`${MACRO_LABELS[key as MacroKey]?.short ?? key} ${formatNumber(Math.round(v))}`);
  }
  return parts.join(' · ');
}

/** One inset section per part of the day, in the order of the day; empty parts are not shown. */
export default function EntrySections({ entries, enabledMacros, caloriesEnabled, canEdit, viewUserId, entryHref, onAdd }: Props) {
  const { t } = useTranslation('dashboard');
  const groups = groupByDayPart(entries);

  if (groups.length === 0) {
    return (
      <EmptyState
        data-testid="entries-empty"
        title={t('entries.emptyList')}
        action={
          onAdd && (
            <button type="button" onClick={onAdd} className="press-fade text-body font-semibold text-tint">
              {t('entries.addFood')}
            </button>
          )
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-5" data-testid="entry-sections">
      {DAY_PARTS.map((part) => {
        const group = groups.find((g) => g.part === part);
        if (!group) return null;
        const kcal = group.entries.reduce((s, e) => s + (e.amount || 0), 0);
        return (
          <ListSection
            key={part}
            data-testid={`entry-section-${part}`}
            header={
              <span className="flex items-baseline justify-between">
                <span>{t(`dayPart.${part satisfies DayPart}`)}</span>
                {caloriesEnabled && <span className="tabular-nums">{t('entries.sectionKcal', { kcal: formatNumber(kcal) })}</span>}
              </span>
            }
          >
            {group.entries.map((entry) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                href={entryHref(entry)}
                enabledMacros={enabledMacros}
                caloriesEnabled={caloriesEnabled}
                canEdit={canEdit}
                viewUserId={viewUserId}
              />
            ))}
          </ListSection>
        );
      })}
    </div>
  );
}

export function EntryRow({ entry, href, enabledMacros, caloriesEnabled, canEdit, viewUserId }: {
  entry: Entry;
  href: string;
  enabledMacros: readonly string[];
  caloriesEnabled: boolean;
  canEdit: boolean;
  viewUserId?: number;
}) {
  const { t } = useTranslation('dashboard');
  const deleteWithUndo = useDeleteEntry();
  const queryClient = useQueryClient();
  const name = entry.name || t('entries.unnamedEntryFallback');
  const componentCount = entry.componentCount ?? 0;

  const row = (
    <SwipeToDelete enabled={canEdit} onDelete={() => void deleteWithUndo(entry)} label={t('entries.deleteEntryAriaLabel')}>
      <PushLink
        to={href}
        // Warm the detail data on press-down so the pushed page opens filled, not as a skeleton.
        onPointerDown={() => void queryClient.prefetchQuery({ ...entryQueryOptions(entry.id, viewUserId), staleTime: 10_000 })}
        data-testid="entry-row"
        aria-label={t('entries.openMeal', { name })}
        className={cn('row-press flex min-h-[52px] w-full items-center gap-3 bg-cell px-4 py-2 text-label no-underline')}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body">{entry.name || '—'}</span>
          <span className="truncate text-footnote tabular-nums text-label-2">
            {entryFootnote(entry, enabledMacros)}
            {componentCount > 0 && <span data-testid="entry-component-count"> · {t('entries.componentCount', { count: componentCount })}</span>}
          </span>
        </span>
        {caloriesEnabled && (
          <span className="shrink-0 text-body tabular-nums text-label-2">{entry.amount ? formatNumber(entry.amount) : '—'}</span>
        )}
        <ChevronRight aria-hidden="true" className="size-[18px] shrink-0 text-label-3" strokeWidth={2.5} />
      </PushLink>
    </SwipeToDelete>
  );
  // Your own entries also answer to right-click and long-press; a linked person's day is read-only.
  if (!canEdit) return row;
  return (
    <ContextMenu
      title={name}
      data-testid="entry-context-menu"
      actions={[{ label: t('entries.deleteEntryAriaLabel'), style: 'destructive', testId: 'entry-context-delete', onClick: () => void deleteWithUndo(entry) }]}
    >
      {row}
    </ContextMenu>
  );
}
