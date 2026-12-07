import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { createTodo, deleteTodo, getTodos, updateTodo } from '@/api/todos';
import { Button } from '@/components/ui/Button';
import { ListSection, TextFieldRow } from '@/components/ui/List';
import { TimePicker } from '@/components/ui/TimePicker';
import { ConfirmDialog } from '@/components/ui/AlertDialog';
import { useToastStore } from '@/stores/toastStore';
import { cn } from '@/lib/utils';
import type { Todo } from '@/types';

const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
type Schedule = Todo['schedule'];

// `t` arrives as a parameter, so static extraction cannot see its namespace.
const dayLabels = (t: TFunction) => DAY_KEYS.map((k) => t(`dashboard:todos.days.${k}`));

function formatSchedule(schedule: Schedule, t: TFunction) {
  if (schedule.type === 'daily') return t('dashboard:todos.dailyOption');
  const labels = dayLabels(t);
  return schedule.days.map((d) => labels[d - 1]).join(', ');
}

function ScheduleEditor({ schedule, onChange }: { schedule: Schedule; onChange: (s: Schedule) => void }) {
  const { t } = useTranslation('dashboard');
  const labels = dayLabels(t);
  const days = schedule.type === 'weekdays' ? schedule.days : [];
  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      <div role="radiogroup" aria-label={t('todos.scheduleLabel')} className="flex gap-2">
        {(['daily', 'weekdays'] as const).map((type) => (
          <button
            key={type}
            type="button"
            role="radio"
            aria-checked={schedule.type === type}
            onClick={() => onChange(type === 'daily' ? { type: 'daily' } : { type: 'weekdays', days: days.length > 0 ? days : [1, 2, 3, 4, 5] })}
            className={cn('press-fade h-8 rounded-full px-3.5 text-subheadline', schedule.type === type ? 'bg-tint text-on-tint' : 'bg-fill-3 text-label')}
          >
            {type === 'daily' ? t('todos.dailyOption') : t('todos.specificDaysOption')}
          </button>
        ))}
      </div>
      {schedule.type === 'weekdays' && (
        <div className="flex flex-wrap gap-1.5">
          {labels.map((label, i) => {
            const day = i + 1;
            const active = days.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  const next = active ? days.filter((d) => d !== day) : [...days, day].sort();
                  if (next.length > 0) onChange({ type: 'weekdays', days: next });
                }}
                className={cn('press-fade h-8 min-w-11 rounded-full px-2.5 text-subheadline', active ? 'bg-tint-soft text-tint' : 'bg-fill-3 text-label-2')}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TodoForm({ initial, submitLabel, busy, onSubmit, onCancel }: {
  initial?: Todo;
  submitLabel: string;
  busy: boolean;
  onSubmit: (v: { name: string; schedule: Schedule; time_of_day: string | null }) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation('dashboard');
  const [name, setName] = useState(initial?.name ?? '');
  const [schedule, setSchedule] = useState<Schedule>(initial?.schedule ?? { type: 'daily' });
  const [time, setTime] = useState(initial?.time_of_day ?? '');
  return (
    <form
      data-testid="todo-form"
      onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSubmit({ name: name.trim(), schedule, time_of_day: time || null }); }}
      className="flex flex-col gap-4"
    >
      <ListSection>
        <TextFieldRow placeholder={t('todos.namePlaceholder')} aria-label={t('todos.namePlaceholder')} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoFocus />
        <ScheduleEditor schedule={schedule} onChange={setSchedule} />
        <div className="flex items-center gap-2 px-4 py-3">
          <TimePicker value={time} onChange={setTime} onClear={() => setTime('')} label={t('todos.timeOfDayAriaLabel')} />
          {time && <Button type="button" size="sm" variant="plain" onClick={() => setTime('')}>{t('todos.clearButton')}</Button>}
        </div>
      </ListSection>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="plain" onClick={onCancel}>{t('todos.cancelButton')}</Button>
        <Button type="submit" disabled={!name.trim() || busy} loading={busy}>{submitLabel}</Button>
      </div>
    </form>
  );
}

/** Create, edit and remove the recurring todos. Pushed from the todos section on Today. */
export default function TodosManagePage() {
  const { t } = useTranslation('dashboard');
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const { data } = useQuery({ queryKey: ['todos'], queryFn: getTodos });
  const [mode, setMode] = useState<{ kind: 'idle' } | { kind: 'add' } | { kind: 'edit'; id: number }>({ kind: 'idle' });
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<Todo | null>(null);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['todos'] });
    void queryClient.invalidateQueries({ queryKey: ['todos-day'] });
  };
  const run = async (fn: () => Promise<unknown>, fail: string) => {
    setBusy(true);
    try {
      await fn();
      setMode({ kind: 'idle' });
      refresh();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : fail);
    }
    setBusy(false);
  };

  const todos = data?.todos ?? [];
  return (
    <div className="flex flex-col gap-6 pb-8" data-testid="todos-manage-page">
      {todos.length > 0 && (
        <ListSection>
          {todos.map((todo) => (
            <div key={todo.id} data-testid="todo-manage-row">
              {mode.kind === 'edit' && mode.id === todo.id ? (
                <div className="p-3">
                  <TodoForm
                    initial={todo}
                    submitLabel={t('todos.saveButton')}
                    busy={busy}
                    onCancel={() => setMode({ kind: 'idle' })}
                    onSubmit={(v) => void run(() => updateTodo(todo.id, v), t('todos.toastUpdateFailed'))}
                  />
                </div>
              ) : (
                <div className="flex min-h-[52px] items-center gap-3 px-4 py-2">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-body">{todo.name}</span>
                    <span className="truncate text-footnote text-label-2">
                      {todo.time_of_day && <>{todo.time_of_day} · </>}{formatSchedule(todo.schedule, t)}
                    </span>
                  </span>
                  <Button size="sm" variant="gray" onClick={() => setMode({ kind: 'edit', id: todo.id })}>{t('todos.editButton')}</Button>
                  <Button size="sm" variant="destructiveTinted" onClick={() => setRemoving(todo)}>{t('todos.removeButton')}</Button>
                </div>
              )}
            </div>
          ))}
        </ListSection>
      )}
      {mode.kind === 'add' ? (
        <TodoForm
          submitLabel={t('todos.addButton')}
          busy={busy}
          onCancel={() => setMode({ kind: 'idle' })}
          onSubmit={(v) => void run(() => createTodo(v), t('todos.toastCreateFailed'))}
        />
      ) : (
        <Button data-testid="todo-add" variant="tinted" onClick={() => setMode({ kind: 'add' })}>{t('todos.addTodoManagerButton')}</Button>
      )}
      <ConfirmDialog
        open={removing != null}
        onOpenChange={(o) => { if (!o) setRemoving(null); }}
        title={t('todos.removeTitle', { name: removing?.name ?? '' })}
        confirmLabel={t('todos.removeButton')}
        destructive
        onConfirm={() => (removing ? run(() => deleteTodo(removing.id), t('todos.toastDeleteFailed')) : undefined)}
      />
    </div>
  );
}
