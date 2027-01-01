import { parseTimeToMinutes } from './timelineUtils';

import type { ScheduleResponse } from './type';

export interface Shift {
  schedule: ScheduleResponse;
  /** 근무일 0시부터의 분 */
  start: number;
  /** 자정을 넘기면 1440 보다 크다 */
  end: number;
}

export interface Overlap {
  start: number;
  end: number;
  shifts: Shift[];
}

/** 하루 근무를 일찍 시작하는 순서로. 종료가 시작보다 빠르면 다음 날까지 일한 것이다 */
export const toShifts = (schedules: ScheduleResponse[]): Shift[] =>
  schedules
    .map((schedule) => {
      const start = parseTimeToMinutes(schedule.start_time);
      const end = parseTimeToMinutes(schedule.end_time);
      return { schedule, start, end: end <= start ? end + 1440 : end };
    })
    .sort((a, b) => a.start - b.start || a.end - b.end);

/** 근무자가 바뀌는 시각마다 나눈 구간과 그 시간에 일하는 사람. 아무도 없는 구간은 뺀다 */
export const getOverlaps = (shifts: Shift[]): Overlap[] => {
  const times = [...new Set(shifts.flatMap(({ start, end }) => [start, end]))].sort(
    (a, b) => a - b,
  );
  return times
    .slice(1)
    .map((end, index) => ({
      start: times[index],
      end,
      shifts: shifts.filter((shift) => shift.start < end && shift.end > times[index]),
    }))
    .filter((overlap) => overlap.shifts.length > 0);
};

/** 1500 → '01:00' */
export const formatMinutes = (minutes: number): string => {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
};
