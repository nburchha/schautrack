import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { searchFoods } from '@/api/foods';
import type { Food } from '@/types';

export const MIN_QUERY = 2;
const DEBOUNCE_MS = 150;

/**
 * Catalog search as you type. Results update while typing and the previous ones
 * stay on screen until the next ones arrive (so the list never flashes empty
 * between keystrokes), but are cleared when the search goes idle so an old
 * search's hits never reappear under a new, unrelated one.
 */
export function useFoodSearch(input: string) {
  const [term, setTerm] = useState('');
  useEffect(() => {
    const trimmed = input.trim();
    const id = setTimeout(() => setTerm(trimmed), DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [input]);

  const active = term.length >= MIN_QUERY;
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ['foods', term],
    queryFn: ({ signal }) => searchFoods(term, signal),
    enabled: active,
    staleTime: 60_000,
  });

  const [foods, setFoods] = useState<Food[]>([]);
  useEffect(() => {
    if (!active) setFoods([]);
    else if (data) setFoods(data.foods);
  }, [active, data]);

  return {
    term,
    active,
    foods,
    isError: active && isError,
    isFetching,
    refetch,
    noResults: active && !isError && !!data && data.foods.length === 0,
  };
}
