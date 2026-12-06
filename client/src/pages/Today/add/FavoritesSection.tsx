import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { listSavedFoodsWithShared } from '@/api/savedFoods';
import { ListSection } from '@/components/ui/List';
import { Button } from '@/components/ui/Button';
import { haptic } from '@/lib/haptics';
import type { BasketAction } from '@/lib/basket';
import type { SavedFood } from '@/types';
import SavedFoodsModal from '@/pages/Dashboard/SavedFoodsModal';

function detail(food: SavedFood): string {
  const parts: string[] = [];
  if (food.amount != null) parts.push(`${food.amount} kcal`);
  for (const [key, val] of Object.entries(food.macros)) if (val != null) parts.push(`${val}g ${key}`);
  return parts.join(' · ');
}

/**
 * Favorites (quick adds): one row each with a round + that puts it in the
 * basket. Foods linked friends share with you sit in their own group, labelled
 * with the owner — tapping one logs what its owner currently has it set to.
 */
export default function FavoritesSection({ dispatch }: { dispatch: (action: BasketAction) => void }) {
  const { t } = useTranslation('dashboard');
  const [manageOpen, setManageOpen] = useState(false);
  const { data } = useQuery({ queryKey: ['savedFoods', 'all'], queryFn: listSavedFoodsWithShared });
  const all = data?.savedFoods ?? [];
  if (all.length === 0) return null;
  const mine = all.filter((f) => !f.owner);
  const shared = all.filter((f) => f.owner);

  const row = (food: SavedFood) => (
    <div key={food.id} data-testid="favorite-row" className="flex min-h-[52px] items-center gap-3 px-4 py-2">
      {food.emoji && <span className="text-xl leading-none" aria-hidden="true">{food.emoji}</span>}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body">{food.name}</span>
        <span className="truncate text-footnote tabular-nums text-label-2">
          {[detail(food), food.owner ? t('savedFoods.chipTooltipOwner', { owner: food.owner }).replace(/^[\s—–-]+/, '') : ''].filter(Boolean).join(' · ')}
        </span>
      </span>
      <button
        type="button"
        data-testid="favorite-add"
        aria-label={food.owner ? t('savedFoods.chipSharedAriaLabel', { name: food.name, owner: food.owner }) : t('add.addFavorite', { name: food.name })}
        onClick={() => {
          haptic('select');
          dispatch({ type: 'addFavorite', line: { savedFoodId: food.id, name: food.name, kcal: food.amount } });
        }}
        className="press-dim grid size-8 shrink-0 place-items-center rounded-full bg-tint text-on-tint"
      >
        <Plus aria-hidden="true" className="size-[18px]" strokeWidth={2.75} />
      </button>
    </div>
  );

  return (
    <>
      <div data-testid="saved-foods-row" className="flex flex-col gap-5">
        <ListSection
          header={
            <span className="flex items-center justify-between">
              <span>{t('savedFoods.sectionTitle')}</span>
              <Button size="sm" variant="plain" className="-my-1.5 normal-case" onClick={() => setManageOpen(true)}>{t('savedFoods.manageButton')}</Button>
            </span>
          }
        >
          {mine.length > 0 ? mine.map(row) : <p className="px-4 py-3 text-subheadline text-label-2">{t('add.noFavorites')}</p>}
        </ListSection>
        {shared.length > 0 && (
          <ListSection header={t('savedFoods.sharedHeading')} data-testid="saved-foods-shared">
            {shared.map(row)}
          </ListSection>
        )}
      </div>
      <SavedFoodsModal isOpen={manageOpen} onClose={() => setManageOpen(false)} />
    </>
  );
}
