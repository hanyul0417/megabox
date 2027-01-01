import { expect, it } from 'vitest';

import { applyDurations, listEndTimes, parseDuration, toTimeInput } from './endTime';
import { buildDays } from './usherSchedule';

import type { ShowDTO } from '../api/dto';

const show = (movie: string, start: number, end: number): ShowDTO => ({
  play_date: '2026-12-26',
  movie,
  kind: '2D(자막)',
  rating: '전체관람가',
  is_adult: false,
  is_dubbed: false,
  hall: '1관',
  start,
  end,
});
const SHOWS = [show('듄', 1385, 1545), show('듄', 510, 670), show('나', 600, 700)];

it('수정한 영화의 모든 회차만 바꾸고 시작시간은 그대로 둔다', () => {
  const result = applyDurations(SHOWS, new Map([['듄', 165]]));
  expect(result.map((s) => [s.start, s.end])).toEqual([
    [1385, 1550],
    [510, 675],
    [600, 700],
  ]);
});

it('문 여는 시간은 수정한 종료시간에서 마이너스 시간을 뺀다', () => {
  const shows = applyDurations([show('듄', 510, 670)], new Map([['듄', 165]]));
  const [day] = buildDays(shows, new Map([['듄', 11]]));
  expect(day.rows.find((row) => row.type === 'end')).toMatchObject({ time: 675, doorAt: 664 });
});

it('영화마다 가장 이른 회차를 보여준다', () => {
  expect(listEndTimes(SHOWS)).toEqual([
    { title: '나', showCount: 1, start: 600, excelEnd: 700 },
    { title: '듄', showCount: 2, start: 510, excelEnd: 670 },
  ]);
});

it('입력한 종료시간으로 상영시간을 구한다', () => {
  const day = { start: 510, excelEnd: 670 };
  const night = { start: 1385, excelEnd: 1545 };
  expect(parseDuration(day, '11:15')).toBe(165);
  expect(toTimeInput(1545)).toBe('01:45');
  expect(parseDuration(night, '01:50')).toBe(165);
  expect(parseDuration({ start: 1450, excelEnd: 1550 }, '01:45')).toBe(95);
  // 비었거나, 시작 전이거나, 엑셀과 한 시간 넘게 다르면 받지 않는다
  expect(parseDuration(day, '')).toBeNull();
  expect(parseDuration(day, '08:00')).toBeNull();
  expect(parseDuration(day, '12:11')).toBeNull();
});
