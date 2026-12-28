import { describe, expect, it } from 'vitest';

import { addWeeks, formatDate, getISOWeek, getWeekDates } from './weekUtils';

describe('weekUtils', () => {
  it('2026년 마지막 주에서 다음 주로 넘어가고 다시 돌아온다', () => {
    const last = getISOWeek(new Date(2026, 11, 28));
    expect(last).toEqual({ year: 2026, week: 53 });

    const next = addWeeks(last.year, last.week, 1);
    expect(next).toEqual({ year: 2027, week: 1 });

    const dates = getWeekDates(next.year, next.week).map(formatDate);
    expect(dates[0]).toBe('2027-01-04');
    expect(dates[6]).toBe('2027-01-10');

    expect(addWeeks(next.year, next.week, 1)).toEqual({ year: 2027, week: 2 });
    expect(addWeeks(next.year, next.week, -1)).toEqual(last);
  });

  it('2020~2040년의 모든 월요일이 자기 주차의 첫날로 계산된다', () => {
    for (let d = new Date(2020, 0, 6); d.getFullYear() <= 2040; d.setDate(d.getDate() + 7)) {
      const { year, week } = getISOWeek(d);
      expect(formatDate(getWeekDates(year, week)[0])).toBe(formatDate(d));
    }
  });
});
