import { useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { createSavedFood, deleteSavedFood, listSavedFoods, updateSavedFood, type SavedFoodPayload } from '@/api/savedFoods';
import { Page } from '@/components/shell/Page';
import { useStackBack } from '@/components/shell/useStackBack';
import { ActionSheet } from '@/components/ui/ActionSheet';
import { CommitFieldRow, DestructiveRow, InsetGroupedList, ListSection, TextFieldRow } from '@/components/ui/List';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { getEnabledMacros, MACRO_LABELS } from '@/lib/macros';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import { invalidateFavorites, snapshotOf } from './favorites';
import { Star } from 'lucide-react';

const BACK = '/settings/favorites';

/** "" → null, a number → the number, anything else → undefined (rejected). */
function parseValue(raw: string): number | null | undefined {
  const v = raw.trim();
  if (v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/**
 * One favorite. An existing one saves each field as you leave it, like the
 * entry page; a new one (`/new`) collects everything and is added with the
 * button in the bar. Blank stays blank: "no value" is not the same as 0.
 */
export default function FavoriteEditPage() {
  const { id } = useParams();
  const isNew = id === 'new';
  const { t } = useTranslation(['settings', 'dashboard']);
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const user = useAuthStore((s) => s.user);
  const back = useStackBack(BACK);
  const caloriesEnabled = user?.macrosEnabled?.calories !== false;
  const macros = useMemo(() => getEnabledMacros(user?.macrosEnabled ?? {}) as string[], [user]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  // Draft for a new favorite, keyed like the payload (name, emoji, amount, <macro>_g).
  const [draft, setDraft] = useState<Record<string, string>>({});

  const { data } = useQuery({ queryKey: ['savedFoods'], queryFn: listSavedFoods });
  const food = isNew ? undefined : data?.savedFoods.find((f) => f.id === Number(id));

  const title = isNew ? t('settings:favorites.add') : (food?.name ?? t('settings:root.favorites'));

  if (!isNew && !data) return <Page title={title} backTo={BACK}><PageSkeleton /></Page>;
  if (!isNew && !food) {
    return <Page title={t('settings:root.favorites')} backTo={BACK}><EmptyState icon={Star} title={t('settings:favorites.notFound')} data-testid="favorite-not-found" /></Page>;
  }

  const saveField = async (payload: SavedFoodPayload) => {
    if (!food) return;
    try {
      await updateSavedFood(food.id, payload);
      invalidateFavorites(queryClient);
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('dashboard:savedFoods.toastUpdateFailed'));
    }
  };
  const saveNumber = (key: keyof SavedFoodPayload) => (raw: string) => {
    const n = parseValue(raw);
    if (n === undefined) { addToast('error', t('dashboard:savedFoods.toastInvalidValue')); return; }
    return saveField({ [key]: n });
  };

  const create = async () => {
    const name = (draft.name ?? '').trim();
    if (!name) { addToast('error', t('dashboard:savedFoods.toastNameRequired')); return; }
    const payload: SavedFoodPayload = { name };
    const emoji = (draft.emoji ?? '').trim();
    if (emoji) payload.emoji = emoji;
    for (const key of ['amount', ...macros.map((m) => `${m}_g`)]) {
      const n = parseValue(draft[key] ?? '');
      if (n === undefined) { addToast('error', t('dashboard:savedFoods.toastInvalidValue')); return; }
      if (n !== null) (payload as Record<string, unknown>)[key] = Math.round(n);
    }
    setBusy(true);
    try {
      await createSavedFood(payload);
      invalidateFavorites(queryClient);
      back();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('dashboard:savedFoods.toastSaveFailed'));
    }
    setBusy(false);
  };

  const remove = async () => {
    if (!food) return;
    const snapshot = snapshotOf(food);
    try {
      await deleteSavedFood(food.id);
      invalidateFavorites(queryClient);
      back();
      addToast('success', t('dashboard:savedFoods.toastDeleted', { name: food.name }), {
        label: t('dashboard:savedFoods.undoLabel'),
        onClick: async () => {
          try {
            await createSavedFood(snapshot);
            invalidateFavorites(queryClient);
          } catch (err) {
            addToast('error', err instanceof Error ? err.message : t('dashboard:savedFoods.toastRestoreFailed'));
          }
        },
      });
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('dashboard:savedFoods.toastDeleteFailed'));
    }
  };

  const macroLabel = (m: string) => MACRO_LABELS[m as keyof typeof MACRO_LABELS]?.label || m;
  const field = (key: string, label: string, opts: { value: string; onSave?: (v: string) => void | Promise<void>; inputMode?: 'tel' | 'numeric' | 'text'; trailing?: string; maxLength?: number; placeholder?: string }) =>
    isNew ? (
      <TextFieldRow
        key={key}
        label={label}
        inputMode={opts.inputMode}
        maxLength={opts.maxLength}
        placeholder={opts.placeholder}
        value={draft[key] ?? ''}
        onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
        trailing={opts.trailing ? <span className="text-body text-label-2">{opts.trailing}</span> : undefined}
        data-testid={`favorite-field-${key}`}
      />
    ) : (
      <CommitFieldRow
        key={key}
        label={label}
        inputMode={opts.inputMode}
        maxLength={opts.maxLength}
        value={opts.value}
        onSave={opts.onSave ?? (() => undefined)}
        trailing={opts.trailing ? <span className="text-body text-label-2">{opts.trailing}</span> : undefined}
        data-testid={`favorite-field-${key}`}
      />
    );

  return (
    <Page
      title={title}
      backTo={BACK}
      data-testid="favorite-edit"
      trailing={isNew ? (
        <button type="button" onClick={() => void create()} disabled={busy || !(draft.name ?? '').trim()} data-testid="favorite-create" className="press-fade h-11 px-3 text-body font-semibold text-tint disabled:opacity-40">
          {t('settings:favorites.save')}
        </button>
      ) : undefined}
    >
      <InsetGroupedList>
        <ListSection>
          {field('name', t('settings:favorites.name'), {
            value: food?.name ?? '',
            maxLength: 80,
            placeholder: t('dashboard:savedFoods.draftNamePlaceholder'),
            onSave: (v) => (v.trim() ? saveField({ name: v.trim() }) : addToast('error', t('dashboard:savedFoods.toastNameRequired'))),
          })}
          {field('emoji', t('settings:favorites.emoji'), {
            value: food?.emoji ?? '',
            maxLength: 4,
            onSave: (v) => saveField({ emoji: v.trim() || null }),
          })}
          {caloriesEnabled && field('amount', t('dashboard:entries.caloriesLabel'), {
            value: food?.amount != null ? String(food.amount) : '',
            inputMode: 'tel',
            trailing: 'kcal',
            onSave: saveNumber('amount'),
          })}
          {macros.map((m) => field(`${m}_g`, macroLabel(m), {
            value: food?.macros[m as keyof typeof food.macros] != null ? String(food?.macros[m as keyof typeof food.macros]) : '',
            inputMode: 'numeric',
            trailing: 'g',
            onSave: saveNumber(`${m}_g` as keyof SavedFoodPayload),
          }))}
        </ListSection>

        {!isNew && (
          <ListSection>
            <DestructiveRow title={t('settings:favorites.delete')} onClick={() => setConfirmDelete(true)} data-testid="favorite-delete" />
          </ListSection>
        )}
      </InsetGroupedList>

      <ActionSheet
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t('settings:favorites.delete')}
        actions={[{ label: t('settings:favorites.delete'), style: 'destructive', testId: 'favorite-delete-confirm', onClick: remove }]}
      />
    </Page>
  );
}
