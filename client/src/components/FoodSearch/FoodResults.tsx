import { useTranslation } from 'react-i18next';
import type { Food } from '@/types';
import { formatNumber } from '@/lib/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ListSection } from '@/components/ui/List';
import { MIN_QUERY, type useFoodSearch } from './useFoodSearch';
import { cn } from '@/lib/utils';

/** The hint, error, empty and result states of a catalog search; a tap on a food calls `onPick`. */
export function FoodResults({ search, onPick }: { search: ReturnType<typeof useFoodSearch>; onPick: (food: Food) => void }) {
  const { t } = useTranslation('dashboard');
  const { active, isError, noResults, foods, isFetching, term, refetch } = search;

  if (!active) {
    return <p className="px-1 text-footnote text-label-2" data-testid="food-search-hint">{t('foodSearch.hint', { min: MIN_QUERY })}</p>;
  }
  if (isError) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-cell bg-cell px-4 py-3" role="alert" data-testid="food-search-error">
        <span className="text-subheadline text-red">{t('foodSearch.error')}</span>
        <Button size="sm" variant="gray" onClick={() => void refetch()}>{t('foodSearch.retry')}</Button>
      </div>
    );
  }
  if (noResults) {
    return <p className="px-1 py-2 text-subheadline text-label-2" data-testid="food-search-empty">{t('foodSearch.noResults', { q: term })}</p>;
  }
  if (foods.length === 0) return null;

  return (
    <ListSection data-testid="food-search-results" className={cn('transition-opacity', isFetching && 'opacity-60')}>
      {foods.map((food) => {
        const usable = food.calories_per_100g != null;
        return (
          <button
            key={food.id}
            type="button"
            disabled={!usable}
            onClick={() => onPick(food)}
            data-testid="food-search-result"
            className="row-press flex min-h-[52px] w-full items-center gap-3 px-4 py-2 text-left disabled:opacity-50"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-body" title={food.name}>{food.name}</span>
              <span className="text-footnote tabular-nums text-label-2">
                {usable ? t('foodSearch.per100g', { kcal: formatNumber(Math.round(food.calories_per_100g ?? 0)) }) : t('foodSearch.noKcal')}
              </span>
            </span>
            <Badge tone="gray" className="uppercase tracking-wider">{t(`foodSearch.source.${food.source}`)}</Badge>
          </button>
        );
      })}
    </ListSection>
  );
}

export default FoodResults;
