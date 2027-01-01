import { useState } from 'react';

import { formatMinutes, getOverlaps, toShifts } from '../model/dayTimeline';
import { formatDate, WEEKDAY_KO } from '../model/weekUtils';

import type { ScheduleResponse } from '../model/type';

import { getPositionBgColor } from '@/entities/user/model/position';
import { cn } from '@/shared/lib/utils';

const HOUR_WIDTH = 44;
const NAME_CELL = 'sticky left-0 z-10 w-20 shrink-0 border-r border-gray-200 bg-white px-2 sm:w-24';

interface DayTimelinePanelProps {
  weekDates: Date[];
  schedules: ScheduleResponse[];
}

/** 하루를 골라 누가 몇 시부터 몇 시까지 함께 일하는지 본다. 세로는 직원, 가로는 시간 */
const DayTimelinePanel = ({ weekDates, schedules }: DayTimelinePanelProps) => {
  // 월요일이 0. 처음에는 오늘 요일을 보여준다
  const [dayIndex, setDayIndex] = useState(() => (new Date().getDay() + 6) % 7);
  const getDaySchedules = (date: Date) =>
    schedules.filter(({ work_date }) => work_date === formatDate(date));

  const shifts = toShifts(getDaySchedules(weekDates[dayIndex]));
  const overlaps = getOverlaps(shifts);
  const together = overlaps.filter((overlap) => overlap.shifts.length > 1);

  const startHour = Math.floor(Math.min(...shifts.map(({ start }) => start)) / 60);
  const endHour = Math.ceil(Math.max(...shifts.map(({ end }) => end)) / 60);
  const hours = shifts.length
    ? Array.from({ length: endHour - startHour }, (_, index) => startHour + index)
    : [];
  const getPosition = ({ start, end }: { start: number; end: number }) => {
    const total = hours.length * 60;
    return {
      left: `${((start - startHour * 60) / total) * 100}%`,
      width: `${((end - start) / total) * 100}%`,
    };
  };
  const gridLines = (
    <div aria-hidden className="absolute inset-0 flex">
      {hours.map((hour) => (
        <span key={hour} className="flex-1 border-l border-gray-100 first:border-l-0" />
      ))}
    </div>
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="px-4 pt-4 sm:px-5">
        <h3 className="text-sm font-bold text-gray-900">시간대별 근무</h3>
        <p className="mt-0.5 text-xs text-gray-500">
          요일을 누르면 그날 누가 몇 시부터 몇 시까지 함께 일하는지 보여줍니다.
        </p>
      </div>

      <div role="group" aria-label="요일 선택" className="grid grid-cols-7 gap-1 p-3 sm:px-5">
        {weekDates.map((date, index) => {
          const isSelected = index === dayIndex;
          return (
            <button
              key={index}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setDayIndex(index)}
              className={cn(
                'flex min-h-12 flex-col items-center justify-center rounded-lg text-xs focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
                isSelected
                  ? 'bg-mega text-white'
                  : cn(
                      'hover:bg-gray-100',
                      index === 5
                        ? 'text-blue-600'
                        : index === 6
                          ? 'text-red-600'
                          : 'text-gray-700',
                    ),
              )}
            >
              <span className="text-sm font-bold">
                {WEEKDAY_KO[index]} {date.getDate()}
              </span>
              <span className={cn('tabular-nums', !isSelected && 'text-gray-500')}>
                {getDaySchedules(date).length}명
              </span>
            </button>
          );
        })}
      </div>

      {shifts.length === 0 ? (
        <p className="border-t border-gray-200 py-12 text-center text-sm text-gray-500">
          이 날은 등록된 근무가 없습니다.
        </p>
      ) : (
        <>
          <div className="overflow-x-auto border-y border-gray-200">
            <div style={{ minWidth: 96 + hours.length * HOUR_WIDTH }}>
              <div className="flex border-b border-gray-200 text-xs text-gray-500">
                <span className={cn(NAME_CELL, 'py-1.5')}>시간</span>
                <div className="flex flex-1">
                  {hours.map((hour) => (
                    <span
                      key={hour}
                      className="flex-1 border-l border-gray-100 py-1.5 pl-1 tabular-nums first:border-l-0"
                    >
                      {hour % 24}시
                    </span>
                  ))}
                </div>
              </div>

              <ul>
                {shifts.map((shift) => {
                  const { id, user_name, user_position } = shift.schedule;
                  const time = `${formatMinutes(shift.start)}~${formatMinutes(shift.end)}`;
                  return (
                    <li key={id} className="flex border-b border-gray-100">
                      <span
                        className={cn(
                          NAME_CELL,
                          'flex items-center text-[13px] font-semibold text-gray-900',
                        )}
                      >
                        <span className="truncate">{user_name}</span>
                      </span>
                      <div className="relative h-10 flex-1">
                        {gridLines}
                        <span
                          title={`${user_name} ${time}`}
                          style={getPosition(shift)}
                          className={cn(
                            'absolute inset-y-1.5 flex items-center overflow-hidden rounded-md px-2 text-xs font-semibold whitespace-nowrap tabular-nums',
                            getPositionBgColor(user_position),
                          )}
                        >
                          {time}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex">
                <span
                  className={cn(
                    NAME_CELL,
                    'flex items-center text-[13px] font-semibold text-gray-600',
                  )}
                >
                  인원
                </span>
                <div className="relative h-10 flex-1">
                  {gridLines}
                  {overlaps.map((overlap) => (
                    <span
                      key={overlap.start}
                      style={getPosition(overlap)}
                      className="absolute inset-y-1.5 px-px"
                    >
                      <span
                        className={cn(
                          'flex h-full items-center justify-center overflow-hidden rounded-md text-xs font-bold whitespace-nowrap',
                          overlap.shifts.length > 1
                            ? 'bg-mega-light text-mega'
                            : 'bg-gray-100 text-gray-500',
                        )}
                      >
                        {overlap.shifts.length}명
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="px-4 py-4 sm:px-5">
            <h4 className="text-[13px] font-bold text-gray-900">함께 일하는 시간</h4>
            {together.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">겹치는 시간이 없습니다.</p>
            ) : (
              <ul className="mt-1 divide-y divide-gray-100">
                {together.map((overlap) => (
                  <li key={overlap.start} className="flex items-baseline gap-3 py-2 text-sm">
                    <span className="w-24 shrink-0 font-semibold text-gray-900 tabular-nums">
                      {formatMinutes(overlap.start)}~{formatMinutes(overlap.end)}
                    </span>
                    <span className="w-8 shrink-0 font-bold text-mega tabular-nums">
                      {overlap.shifts.length}명
                    </span>
                    <span className="min-w-0 text-gray-700">
                      {overlap.shifts.map(({ schedule }) => schedule.user_name).join(', ')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
};

export default DayTimelinePanel;
