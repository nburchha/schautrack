import { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { getTodosDay, toggleTodo } from '@/api/todos';
import { ListSection, NavigationRow } from '@/components/ui/List';
import { haptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import type { TodoDay } from '@/types';

type TodoState = 'completed' | 'overdue' | 'upcoming';

const todayIn = (tz: string) => new Date().toLocaleDateString('en-CA', { timeZone: tz });
const nowIn = (tz: string) => new Date().toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false });

export function todoState(todo: TodoDay, viewDate: string, todayStr: string, currentTime: string): TodoState {
  if (todo.completed) return 'completed';
  if (viewDate < todayStr) return 'overdue';
  if (viewDate > todayStr) return 'upcoming';
  if (!todo.time_of_day) return 'overdue';
  return todo.time_of_day <= currentTime ? 'overdue' : 'upcoming';
}

function missedLabel(missedSince: string | undefined, viewDate: string, t: TFunction): string | null {
  if (!missedSince) return null;
  const days = Math.round((new Date(`${viewDate}T12:00:00`).getTime() - new Date(`${missedSince}T12:00:00`).getTime()) / 86_400_000);
  if (days <= 0) return null;
  return days === 1 ? t('dashboard:todos.missedYesterday') : t('dashboard:todos.missedDaysAgo', { count: days });
}

/**
 * The day's recurring todos as a checklist. Tapping the circle completes it
 * (optimistically); "Manage" opens the full editor. Absent when the account has
 * todos switched off or, for a linked account, did not share them.
 */
export default function TodosSection({ date, userId, canEdit, timezone }: {
  date: string;
  userId: number;
  canEdit: boolean;
  timezone: string;
}) {
  const { t } = useTranslation('dashboard');
  const queryClient = useQueryClient();
  const [tick, setTick] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `tick` forces the per-minute recompute
  const todayStr = useMemo(() => todayIn(timezone), [timezone, tick]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- same
  const currentTime = useMemo(() => nowIn(timezone), [timezone, tick]);
  const isToday = date === todayStr;

  // Overdue/upcoming flips as the day goes on.
  useEffect(() => {
    if (!isToday) return;
    const id = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, [isToday]);

  const key = ['todos-day', userId, date];
  const { data } = useQuery({ queryKey: key, queryFn: () => getTodosDay(date, userId), enabled: !!date && !!userId });
  if (!data?.enabled) return null;

  const toggle = async (todo: TodoDay) => {
    if (!canEdit) return;
    haptic('select');
    queryClient.setQueryData(key, (old: typeof data | undefined) => old && {
      ...old,
      todos: old.todos.map((a) => (a.id === todo.id
        ? { ...a, completed: !a.completed, missed_since: undefined, streak: a.completed ? Math.max(0, a.streak - 1) : a.streak + 1 }
        : a)),
    });
    try {
      await toggleTodo(todo.id, date);
    } finally {
      void queryClient.invalidateQueries({ queryKey: key });
    }
  };

  const done = data.todos.filter((a) => a.completed).length;
  const header = (
    <span className="flex items-baseline justify-between">
      <span>{t('todos.sectionTitle')}</span>
      {data.todos.length > 0 && <span className="tabular-nums">{t('todos.progressCount', { completed: done, total: data.todos.length })}</span>}
    </span>
  );

  if (data.todos.length === 0 && !canEdit) return null;

  return (
    <ListSection header={header} data-testid="todos-section">
      {data.todos.map((todo) => {
        const state = todoState(todo, date, todayStr, currentTime);
        const missed = missedLabel(todo.missed_since, date, t);
        return (
          <div key={todo.id} data-testid="todo-row" className="flex min-h-11 items-center gap-3 px-4 py-2">
            <button
              type="button"
              role="checkbox"
              aria-checked={todo.completed}
              disabled={!canEdit}
              onClick={() => void toggle(todo)}
              aria-label={todo.completed ? t('todos.uncheckAriaLabel', { name: todo.name }) : t('todos.checkAriaLabel', { name: todo.name })}
              className={cn(
                'grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors',
                state === 'completed' ? 'border-tint bg-tint text-on-tint' : state === 'overdue' ? 'border-red' : 'border-label-3',
              )}
            >
              {todo.completed && <Check aria-hidden="true" className="size-3.5" strokeWidth={3.5} />}
            </button>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={cn('truncate text-body', state === 'completed' && 'text-label-2 line-through')}>{todo.name}</span>
              {missed && <span className="text-footnote text-red">{missed}</span>}
            </span>
            {todo.streak > 1 && <span className="text-footnote font-medium text-tint">{t('todos.streakDays', { count: todo.streak })}</span>}
            {todo.time_of_day && <span className="text-footnote tabular-nums text-label-2">{todo.time_of_day}</span>}
          </div>
        );
      })}
      {canEdit && (
        <NavigationRow
          to="/today/todos"
          data-testid="todos-manage"
          title={data.todos.length === 0 ? t('todos.addTodoButton') : t('todos.manageTitle')}
        />
      )}
    </ListSection>
  );
}
