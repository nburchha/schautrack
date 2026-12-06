import { Plus, Star } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { createSavedFood, deleteSavedFood, listSavedFoods } from '@/api/savedFoods';
import { Page } from '@/components/shell/Page';
import PushLink from '@/components/shell/PushLink';
import { EmptyState } from '@/components/ui/EmptyState';
import { InsetGroupedList, ListSection, NavigationRow } from '@/components/ui/List';
import { QueryError } from '@/components/ui/QueryError';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { SwipeToDelete } from '@/components/ui/SwipeToDelete';
import { useToastStore } from '@/stores/toastStore';
import { favoriteSummary, invalidateFavorites, snapshotOf } from './favorites';
import type { SavedFood } from '@/types';
import { useAuthStore } from '@/stores/authStore';

/**
 * Favorites: your saved foods, one row each; a tap opens the editor, a swipe
 * deletes (with Undo). The + in the bar starts a new one. The Add sheet lists
 * the same foods as quick adds.
 */
export default function FavoritesPage() {
  const { t } = useTranslation(['settings', 'dashboard']);
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const caloriesEnabled = useAuthStore((s) => s.user?.macrosEnabled?.calories !== false);
  const { data, isError, error, isFetching, refetch } = useQuery({ queryKey: ['savedFoods'], queryFn: listSavedFoods });
  const foods = data?.savedFoods ?? [];

  const remove = async (food: SavedFood) => {
    const snapshot = snapshotOf(food);
    try {
      await deleteSavedFood(food.id);
      invalidateFavorites(queryClient);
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

  return (
    <Page
      title={t('settings:root.favorites')}
      backTo="/settings"
      data-testid="favorites-page"
      trailing={
        <PushLink to="/settings/favorites/new" aria-label={t('settings:favorites.add')} data-testid="favorite-new" className="press-fade grid size-11 place-items-center rounded-full text-tint">
          <Plus aria-hidden="true" className="size-6" strokeWidth={2.25} />
        </PushLink>
      }
    >
      {isError && !data ? (
        <QueryError error={error} onRetry={() => void refetch()} retrying={isFetching} />
      ) : !data ? (
        <PageSkeleton />
      ) : foods.length === 0 ? (
        <EmptyState icon={Star} title={t('settings:favorites.empty')} data-testid="favorites-empty" />
      ) : (
        <InsetGroupedList>
          <ListSection>
            {foods.map((food) => (
              <SwipeToDelete key={food.id} enabled onDelete={() => void remove(food)} label={t('settings:favorites.delete')}>
                <NavigationRow
                  to={`/settings/favorites/${food.id}`}
                  title={`${food.emoji ? `${food.emoji} ` : ''}${food.name}`}
                  subtitle={favoriteSummary(food, caloriesEnabled) || undefined}
                  data-testid="favorite-item"
                />
              </SwipeToDelete>
            ))}
          </ListSection>
        </InsetGroupedList>
      )}
    </Page>
  );
}
