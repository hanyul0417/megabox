import type { HomeScheduleItem } from './ScheduleListItem';

import { cn } from '@/shared/lib/utils';

interface WeekStripProps {
  schedules: HomeScheduleItem[];
  today: Date;
  isLoading?: boolean;
}

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'] as const;

function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** 이번 주 월~일의 내 근무를 한 줄로 보여준다 */
const WeekStrip = ({ schedules, today, isLoading = false }: WeekStripProps) => {
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const todayKey = toDateKey(today);

  return (
    <ol className="grid grid-cols-7 gap-1 sm:gap-2" aria-label="이번 주 내 근무">
      {WEEKDAYS.map((weekday, index) => {
        const date = new Date(monday);
        date.setDate(monday.getDate() + index);
        const key = toDateKey(date);
        const isToday = key === todayKey;
        const shifts = schedules.filter((s) => s.work_date === key);

        return (
          <li key={key} className="flex min-w-0 flex-col items-center">
            <span
              className={cn(
                'text-xs',
                index === 5 && 'text-blue-600',
                index === 6 && 'text-red-500',
                index < 5 && 'text-gray-500',
              )}
            >
              {weekday}
            </span>
            <span
              aria-current={isToday ? 'date' : undefined}
              className={cn(
                'mt-1 mb-2 flex size-8 items-center justify-center rounded-full text-[15px] font-semibold tabular-nums',
                isToday ? 'bg-mega text-white' : 'text-gray-800',
              )}
            >
              {date.getDate()}
            </span>

            {isLoading ? (
              <span className="h-14 w-full animate-pulse rounded-lg bg-white/60" />
            ) : shifts.length > 0 ? (
              shifts.map((shift) => (
                <span
                  key={shift.id}
                  className={cn(
                    'mb-1 flex h-14 w-full flex-col items-center justify-center rounded-lg text-xs leading-snug font-semibold tabular-nums sm:text-[13px]',
                    key < todayKey ? 'bg-white/70 text-gray-500' : 'bg-leaf-accent text-green-950',
                  )}
                >
                  <span>{shift.start_time.slice(0, 5)}</span>
                  <span>{shift.end_time.slice(0, 5)}</span>
                </span>
              ))
            ) : (
              <span className="flex h-14 w-full items-center justify-center text-xs text-gray-400">
                <span className="sr-only">근무 없음</span>
                <span aria-hidden="true">·</span>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
};

export default WeekStrip;
