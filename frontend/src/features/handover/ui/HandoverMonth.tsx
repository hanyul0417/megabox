import { isSameMonth, isToday } from 'date-fns';

import { formatDay, getWeekdayColor, toKey, WEEKDAYS } from '../model/calendar';

import type { HandoverNoteDTO } from '../api/dto';
import type { GetAuthorColor } from '../model/authorColors';

import { cn } from '@/shared/lib/utils';

const MAX_ITEMS = 3;

interface HandoverMonthProps {
  month: Date;
  days: Date[];
  notesByDate: Map<string, HandoverNoteDTO[]>;
  onSelect: (key: string) => void;
  getColor: GetAuthorColor;
}

/** 월간 달력 — 날짜를 누르면 그날의 인수인계로 이동한다. 좁은 화면에서는 작성자 색 점만 표시 */
const HandoverMonth = ({ month, days, notesByDate, onSelect, getColor }: HandoverMonthProps) => (
  <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
    <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50">
      {WEEKDAYS.map((label, i) => (
        <span
          key={label}
          className={cn('py-2.5 text-center text-xs font-semibold', getWeekdayColor(days[i]))}
        >
          {label}
        </span>
      ))}
    </div>
    <div className="grid grid-cols-7 gap-px bg-gray-100">
      {days.map((day) => {
        const key = toKey(day);
        const notes = notesByDate.get(key) ?? [];
        return (
          <button
            key={key}
            type="button"
            onClick={() => onSelect(key)}
            aria-label={`${formatDay(day)}, 인수인계 ${notes.length}건`}
            className={cn(
              'flex min-h-16 min-w-0 flex-col items-center gap-1 bg-white p-1.5 text-left transition-colors sm:min-h-28 sm:items-stretch',
              'hover:bg-mega-soft focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none focus-visible:ring-inset',
              !isSameMonth(day, month) && 'bg-gray-50 opacity-50',
            )}
          >
            <span
              className={cn(
                'flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                isToday(day)
                  ? 'bg-mega text-white'
                  : day.getDay() === 0 || day.getDay() === 6
                    ? getWeekdayColor(day)
                    : 'text-gray-700',
              )}
            >
              {day.getDate()}
            </span>

            <span className="flex flex-wrap justify-center gap-0.5 sm:hidden">
              {notes.slice(0, 6).map((note) => (
                <span
                  key={note.id}
                  style={{ backgroundColor: getColor(note.author_id).solid }}
                  className={cn('size-1.5 rounded-full', note.completed_at && 'opacity-40')}
                />
              ))}
            </span>

            <span className="hidden flex-col gap-1 sm:flex">
              {notes.slice(0, MAX_ITEMS).map((note) => {
                const color = getColor(note.author_id);
                return (
                  <span
                    key={note.id}
                    style={{ backgroundColor: color.soft, color: color.text }}
                    className={cn(
                      'truncate rounded-md px-1.5 py-1 text-[11px] leading-tight font-medium',
                      note.completed_at && 'line-through opacity-55',
                    )}
                  >
                    {note.is_important && <b className="mr-1 text-danger">!</b>}
                    {note.content.split('\n')[0]}
                  </span>
                );
              })}
              {notes.length > MAX_ITEMS && (
                <span className="px-1.5 text-[11px] text-muted-foreground">
                  +{notes.length - MAX_ITEMS}건
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  </div>
);

export default HandoverMonth;
