import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { addComponent } from '@/api/entries';
import { useFoodSearch } from '@/components/FoodSearch/useFoodSearch';
import { FoodResults } from '@/components/FoodSearch/FoodResults';
import GramsPage from '@/pages/Today/add/GramsPage';
import { Page } from '@/components/shell/Page';
import { SearchField } from '@/components/ui/SearchField';
import { useDashboardConfig } from '@/hooks/useDashboardConfig';
import { useToastStore } from '@/stores/toastStore';
import type { Food } from '@/types';

/** Search the catalog, pick a food, enter grams: it becomes a component of this entry. */
export default function AddComponentPage() {
  const { t } = useTranslation('dashboard');
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const config = useDashboardConfig();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Food | null>(null);
  const search = useFoodSearch(query);
  const entryId = Number(id);

  const add = async (food: Food, grams: number) => {
    try {
      const res = await addComponent(entryId, { food_id: food.id, grams });
      queryClient.setQueryData(['entry', entryId, null], res);
      for (const k of ['dashboard', 'day-entries', 'overview']) void queryClient.invalidateQueries({ queryKey: [k] });
      addToast('success', t('meal.addPage.toastAdded', { name: food.name }));
      navigate(`/today/entries/${id}`);
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : t('meal.addPage.toastFailed'));
    }
  };

  return (
    <Page title={t('meal.addPage.title')} backTo={`/today/entries/${id}`}>
      <div className="flex flex-col gap-4" data-testid="add-component">
        {picked ? (
          <GramsPage food={picked} addLabel={t('meal.addPage.add')} enabledMacros={config.data?.enabledMacros ?? []} onAdd={(grams) => void add(picked, grams)} />
        ) : (
          <>
            <SearchField
              value={query}
              onValueChange={setQuery}
              placeholder={t('foodSearch.placeholder')}
              aria-label={t('foodSearch.ariaLabel')}
              data-testid="food-search-input"
              autoFocus
            />
            <FoodResults search={search} onPick={setPicked} />
          </>
        )}
      </div>
    </Page>
  );
}
