import { describe, expect, it } from 'vitest';

import { buildDays, formatTime, listMovies } from './usherSchedule';

import type { ShowDTO } from '../api/dto';

const show = (movie: string, hall: string, start: number, end: number, date = '2026-12-26') =>
  ({
    play_date: date,
    movie,
    kind: '2D(자막)',
    rating: '전체관람가',
    is_adult: false,
    is_dubbed: false,
    hall,
    start,
    end,
  }) satisfies ShowDTO;

describe('어셔 스케줄', () => {
  it('시작 줄은 10분 뒤 문 닫는 시간, 종료 줄은 문 여는 시간 순서로 놓는다', () => {
    const [day] = buildDays(
      [show('어벤져스', '1관', 510, 670), show('듄', '3관', 650, 820)],
      new Map([
        ['어벤져스', 11],
        ['듄', 5],
      ]),
    );
    expect(day.rows.map((r) => [formatTime(r.time), formatTime(r.doorAt), r.hall])).toEqual([
      ['08:30', '08:40', '1관'],
      // 듄은 10:50 에 시작하지만 문은 11:00 에 닫으니, 10:59 에 여는 어벤져스 뒤에 온다
      ['11:10', '10:59', '1관'],
      ['10:50', '11:00', '3관'],
      ['13:40', '13:35', '3관'],
    ]);
  });

  it('같은 시간이면 문 여는 일이 먼저, 그다음 상영관 번호순이다', () => {
    const [day] = buildDays(
      [show('A', '10관', 600, 700), show('A', '2관', 600, 700), show('A', '1관', 500, 610)],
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
