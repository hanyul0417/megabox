import { describe, expect, it } from 'vitest';

import { buildDays, formatTime, listMovies } from './usherSchedule';

import type { UsherShowDTO } from '../api/dto';

const show = (movie: string, hall: string, start: number, end: number, date = '2026-12-26') =>
  ({ play_date: date, movie, is_adult: false, hall, start, end }) satisfies UsherShowDTO;

describe('어셔 스케줄', () => {
  it('종료 줄은 퇴장시간에서 마이너스 시간을 뺀 문 여는 시간 순서로 놓는다', () => {
    const [day] = buildDays(
      [show('어벤져스', '1관', 510, 670), show('듄', '3관', 660, 820)],
      new Map([
        ['어벤져스', 11],
        ['듄', 5],
      ]),
    );
    expect(day.rows.map((r) => [formatTime(r.time), r.openAt && formatTime(r.openAt), r.hall]))
      // 어벤져스 퇴장은 11:10 이지만 10:59 에 문을 여니 11:00 시작보다 앞에 온다
      .toEqual([
        ['08:30', null, '1관'],
        ['11:10', '10:59', '1관'],
        ['11:00', null, '3관'],
        ['13:40', '13:35', '3관'],
      ]);
  });

  it('같은 시간이면 문 여는 일이 먼저, 그다음 상영관 번호순이다', () => {
    const [day] = buildDays(
      [show('A', '10관', 600, 700), show('A', '2관', 600, 700), show('A', '1관', 500, 600)],
      new Map([['A', 0]]),
    );
    expect(day.rows.slice(1, 4).map((r) => `${r.type} ${r.hall}`)).toEqual([
      'end 1관',
      'start 2관',
      'start 10관',
    ]);
  });

  it('상영일마다 나누고, 자정이 넘은 시간은 24시 이후로 표시한다', () => {
    const days = buildDays(
      [show('A', '1관', 1385, 1545, '2026-12-27'), show('A', '1관', 500, 600)],
      new Map([['A', 5]]),
    );
    expect(days.map((d) => d.date)).toEqual(['2026-12-26', '2026-12-27']);
    expect(formatTime(days[1].rows[1].time)).toBe('25:45');
  });

  it('마이너스 시간이 없는 영화가 있으면 만들지 않는다', () => {
    expect(() => buildDays([show('A', '1관', 500, 600)], new Map())).toThrow();
  });

  it('영화별 상영 횟수를 센다', () => {
    const movies = listMovies([
      show('나', '1관', 1, 2),
      show('가', '2관', 1, 2),
      show('나', '3관', 1, 2),
    ]);
    expect(movies.map((m) => [m.title, m.showCount])).toEqual([
      ['가', 1],
      ['나', 2],
    ]);
  });
});
