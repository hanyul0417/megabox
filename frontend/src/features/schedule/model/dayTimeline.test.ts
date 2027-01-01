import { expect, it } from 'vitest';

import { formatMinutes, getOverlaps, toShifts } from './dayTimeline';

import type { ScheduleResponse } from './type';

const overlaps = (...rows: [string, string, string][]) =>
  getOverlaps(
    toShifts(
      rows.map(
        ([user_name, start_time, end_time]) =>
          ({ user_name, start_time, end_time }) as ScheduleResponse,
      ),
    ),
  ).map(
    ({ start, end, shifts }) =>
      `${formatMinutes(start)}~${formatMinutes(end)} ${shifts.map((s) => s.schedule.user_name).join()}`,
  );

it('근무자가 바뀔 때마다 나누고, 자정을 넘긴 근무도 이어서 계산한다', () => {
  expect(
    overlaps(['마감', '19:00', '01:00'], ['오픈', '12:00', '19:00'], ['중간', '16:30', '22:30']),
  ).toEqual([
    '12:00~16:30 오픈',
    '16:30~19:00 오픈,중간',
    '19:00~22:30 중간,마감',
    '22:30~01:00 마감',
  ]);
});

it('아무도 없는 시간은 뺀다', () => {
  expect(overlaps(['가', '09:00', '10:00'], ['나', '12:00', '13:00'])).toEqual([
    '09:00~10:00 가',
    '12:00~13:00 나',
  ]);
  expect(overlaps()).toEqual([]);
});
