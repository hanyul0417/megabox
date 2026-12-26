import { describe, expect, it } from 'vitest';

import { buildCustomerTimetables } from './customerTimetable';

import type { ShowDTO } from '../api/dto';

const show = (movie: string, start: number, kind = '2D(자막)'): ShowDTO => ({
  play_date: '2026-12-26',
  movie,
  kind,
  rating: '전체관람가',
  is_adult: false,
  is_dubbed: false,
  hall: '1관',
  start,
  end: start + 110,
});

describe('타임테이블', () => {
  it('시작시간을 왼쪽부터 채우고 8개를 넘으면 다음 줄로 넘긴다', () => {
    const shows = Array.from({ length: 9 }, (_, i) => show('듄', 900 - i * 10));
    const [{ movies }] = buildCustomerTimetables(shows);
    expect(movies[0].lines).toEqual([[820, 830, 840, 850, 860, 870, 880, 890], [900]]);
    expect(movies[0].duration).toBe(110);
    expect(buildCustomerTimetables(shows.slice(1))[0].movies[0].lines).toHaveLength(1);
  });

  it('더빙과 자막을 나누고, 상영이 많은 영화를 위에 둔다', () => {
    const [{ movies }] = buildCustomerTimetables([
      show('(더빙) 앵그리버드', 500, '2D(더빙)'),
      show('앵그리버드', 510),
      show('앵그리버드', 700),
    ]);
    expect(movies.map((m) => [m.title, m.kind])).toEqual([
      ['앵그리버드', '2D(자막)'],
      ['앵그리버드', '2D(더빙)'],
    ]);
  });
});
