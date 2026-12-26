import { isToday } from 'date-fns';

import { formatDay, getWeekdayColor, toKey, WEEKDAYS } from '../model/calendar';

import HandoverCard from './HandoverCard';

import type { HandoverAdminDTO, HandoverNoteDTO } from '../api/dto';
import type { GetAuthorColor } from '../model/authorColors';

import { cn } from '@/shared/lib/utils';

interface HandoverWeekProps {
  days: Date[];
  notesByDate: Map<string, HandoverNoteDTO[]>;
  /** 하루만 볼 때의 날짜. null 이면 한 주 전체 */
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
  admins: HandoverAdminDTO[];
  getColor: GetAuthorColor;
  myId: number | undefined;
  focusedNoteId: number | null;
}

/** 요일 줄 + 날짜별 인수인계 (최근 날짜가 위) */
const HandoverWeek = ({
  days,
  notesByDate,
  selectedKey,
  onSelect,
  admins,
  getColor,
  myId,
  focusedNoteId,
}: HandoverWeekProps) => {
  const shownDays = days
    .filter((day) =>
      selectedKey === null ? notesByDate.has(toKey(day)) : toKey(day) === selectedKey,
    )
    .reverse();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-7 gap-1 rounded-2xl border border-gray-200 bg-white p-1.5">
        {days.map((day, i) => {
          const key = toKey(day);
          const notes = notesByDate.get(key) ?? [];
          const isSelected = key === selectedKey;
          const authorIds = [...new Set(notes.map((note) => note.author_id))];
          return (
            <button
              key={key}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${formatDay(day)}, 인수인계 ${notes.length}건`}
              onClick={() => onSelect(isSelected ? null : key)}
              className={cn(
                'flex min-w-0 flex-col items-center gap-1 rounded-xl py-2 transition-colors',
                'focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
                isSelected ? 'bg-mega text-white' : 'hover:bg-gray-50',
              )}
            >
              <span
                className={cn(
                  'text-[11px] font-medium',
                  isSelected ? 'text-white/70' : getWeekdayColor(day),
                )}
              >
                {WEEKDAYS[i]}
              </span>
              <span
                className={cn(
                  'flex size-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums',
                  isToday(day) && !isSelected && 'bg-ice-soft text-mega',
                )}
              >
                {day.getDate()}
              </span>
              <span className="flex h-1.5 gap-0.5">
                {authorIds.slice(0, 4).map((id) => (
                  <span
                    key={id ?? 'former'}
                    style={{ backgroundColor: getColor(id).solid }}
                    className={cn('size-1.5 rounded-full', isSelected && 'ring-1 ring-white/70')}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      {shownDays.length === 0 && (
        <p className="rounded-2xl border border-dashed border-gray-300 py-14 text-center text-sm text-muted-foreground">
          이번 주에 작성된 인수인계가 없습니다.
        </p>
      )}

      {shownDays.map((day) => {
        const notes = notesByDate.get(toKey(day)) ?? [];
        return (
          <section key={toKey(day)} className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-700">
              {formatDay(day)}
              {isToday(day) && (
                <span className="rounded-md bg-ice-soft px-1.5 py-0.5 text-[11px] leading-none font-bold text-mega">
                  오늘
                </span>
              )}
              {selectedKey !== null && (
                <button
                  type="button"
                  onClick={() => onSelect(null)}
                  className="ml-auto rounded text-xs font-medium text-mega-secondary hover:underline"
                >
                  한 주 전체 보기
                </button>
              )}
            </h2>
            {notes.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-gray-300 py-14 text-center text-sm text-muted-foreground">
                작성된 인수인계가 없습니다.
              </p>
            ) : (
              notes.map((note) => (
                <HandoverCard
                  key={note.id}
                  note={note}
                  admins={admins}
                  getColor={getColor}
                  myId={myId}
                  isFocused={note.id === focusedNoteId}
                />
              ))
            )}
          </section>
        );
      })}
    </div>
  );
};

export default HandoverWeek;
