import { useTranslation } from 'react-i18next';
import { Sheet } from '@/components/ui/Sheet';
import MonthCalendar from '@/components/MonthCalendar';

/** The month calendar as a sheet over Today; tap a day to open it. */
export default function MonthCalendarSheet({ open, onClose, userId, date, todayStr, onSelect }: {
  open: boolean;
  onClose: () => void;
  userId?: number;
  date: string;
  todayStr: string;
  onSelect: (date: string) => void;
}) {
  const { t } = useTranslation('dashboard');
  return (
    <Sheet open={open} onClose={onClose} title={t('calendar.title')} data-testid="month-calendar">
      <MonthCalendar userId={userId} date={date} todayStr={todayStr} active={open} onSelect={(d) => { onSelect(d); onClose(); }} />
    </Sheet>
  );
}
