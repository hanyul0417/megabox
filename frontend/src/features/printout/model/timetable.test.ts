import { describe, expect, it } from 'vitest';

import { buildTimetables } from './timetable';

import type { ShowDTO } from '../api/dto';

const show = (hall: string, start: number, date = '2026-12-26'): ShowDTO => ({
  play_date: date,
  movie: '듄',
  is_adult: false,
  is_dubbed: false,
  hall,
  start,
  end: start + 100,
});

describe('상영시간표', () => {
  it('상영관은 번호순, 회차는 시작 시간순이고 광고는 1회차 20분 전이다', () => {
    const [table] = buildTimetables([
      show('10관', 600),
      show('2관', 900),
      show('2관', 510),
      show('2관', 700),
    ]);
    expect(table.halls.map((h) => [h.name, h.adStart, h.shows.map((s) => s.start)])).toEqual([
      ['2관', 490, [510, 700, 900]],
      ['10관', 580, [600]],
    ]);
    expect(table.roundCount).toBe(3);
  });

  it('상영일마다 표를 나눈다', () => {
    const tables = buildTimetables([show('1관', 500, '2026-12-27'), show('1관', 500)]);
    expect(tables.map((t) => t.date)).toEqual(['2026-12-26', '2026-12-27']);
  });
});
