import type { ShowDTO } from '../api/dto';

/** 한 줄에 넣는 상영 수. 넘으면 다음 줄로 이어진다 */
export const SHOWS_PER_LINE = 8;

export interface CustomerMovie {
  key: string;
  title: string;
  kind: string;
  rating: string;
  /** 상영시간(분) */
  duration: number;
  /** 시작시간을 줄마다 SHOWS_PER_LINE 개씩 나눈 것 */
  lines: number[][];
}

export interface CustomerTimetable {
  date: string;
  movies: CustomerMovie[];
}

/** 상영일별로 영화마다 시작시간을 모은다. 상영이 많은 영화가 위로 온다 */
export const buildCustomerTimetables = (shows: ShowDTO[]): CustomerTimetable[] => {
  const dates = [...new Set(shows.map(({ play_date }) => play_date))].sort();

  return dates.map((date) => {
    // 같은 영화라도 더빙과 자막은 고객이 구분할 수 있게 나눈다
    const groups = new Map<string, ShowDTO[]>();
    for (const show of shows) {
      if (show.play_date !== date) continue;
      const key = `${show.movie}|${show.kind}`;
      groups.set(key, [...(groups.get(key) ?? []), show]);
    }
    const movies = [...groups]
      .sort(([, a], [, b]) => b.length - a.length || a[0].movie.localeCompare(b[0].movie, 'ko'))
      .map(([key, group]) => {
        const [{ movie, kind, rating, start, end }] = group;
        const starts = group.map((show) => show.start).sort((a, b) => a - b);
        return {
          key,
          // 더빙·자막은 상영종류로 따로 보여주므로 제목 앞의 표시는 뺀다
          title: movie.replace(/^\((더빙|자막)\)\s*/, ''),
          kind,
          rating,
          duration: end - start,
          lines: Array.from({ length: Math.ceil(starts.length / SHOWS_PER_LINE) }, (_, line) =>
            starts.slice(line * SHOWS_PER_LINE, (line + 1) * SHOWS_PER_LINE),
          ),
        };
      });
    return { date, movies };
  });
};
