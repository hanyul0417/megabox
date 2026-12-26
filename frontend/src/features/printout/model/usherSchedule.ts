import type { UsherShowDTO } from '../api/dto';

/** 영화가 시작하고 몇 분 뒤에 문을 닫는지 */
const CLOSE_AFTER_MINUTES = 10;

export interface UsherRow {
  key: string;
  type: 'start' | 'end';
  /** 상영 시작 또는 퇴장시간 */
  time: number;
  /** 문으로 가야 하는 시간 — 시작 줄은 닫는 시간, 종료 줄은 여는 시간 */
  doorAt: number;
  hall: string;
  movie: string;
  isAdult: boolean;
}

export interface UsherDay {
  date: string;
  showCount: number;
  rows: UsherRow[];
}

export interface UsherMovie {
  title: string;
  isAdult: boolean;
  showCount: number;
}

/** 1545 → '25:45' */
export const formatTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** 파일에 나온 영화 목록 (이름순) */
export const listMovies = (shows: UsherShowDTO[]): UsherMovie[] => {
  const movies = new Map<string, UsherMovie>();
  for (const { movie, is_adult } of shows) {
    const found = movies.get(movie);
    if (found) found.showCount += 1;
    else movies.set(movie, { title: movie, isAdult: is_adult, showCount: 1 });
  }
  return [...movies.values()].sort((a, b) => a.title.localeCompare(b.title, 'ko'));
};

/** 상영일별로 시작과 종료를 한 줄씩 만들어 문으로 가는 시간순으로 섞는다 */
export const buildDays = (
  shows: UsherShowDTO[],
  minutesByMovie: ReadonlyMap<string, number>,
): UsherDay[] => {
  const dates = [...new Set(shows.map(({ play_date }) => play_date))].sort();

  return dates.map((date) => {
    const dayShows = shows.filter(({ play_date }) => play_date === date);
    const rows = dayShows.flatMap((show, index): UsherRow[] => {
      const minutes = minutesByMovie.get(show.movie);
      // 시간이 빠진 채로 출력되면 문을 못 열게 되므로 만들지 않는다
      if (minutes === undefined) throw new Error(`마이너스 시간이 없는 영화: ${show.movie}`);
      const common = { hall: show.hall, movie: show.movie, isAdult: show.is_adult };
      return [
        {
          key: `${index}-start`,
          type: 'start',
          time: show.start,
          doorAt: show.start + CLOSE_AFTER_MINUTES,
          ...common,
        },
        {
          key: `${index}-end`,
          type: 'end',
          time: show.end,
          doorAt: show.end - minutes,
          ...common,
        },
      ];
    });
    rows.sort(
      (a, b) =>
        a.doorAt - b.doorAt ||
        // 같은 시간이면 문 여는 일이 먼저
        a.type.localeCompare(b.type) ||
        a.hall.localeCompare(b.hall, 'ko', { numeric: true }),
    );
    return { date, showCount: dayShows.length, rows };
  });
};
