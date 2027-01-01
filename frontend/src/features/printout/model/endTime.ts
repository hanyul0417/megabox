import type { ShowDTO } from '../api/dto';

/** 이보다 많이 차이 나면 잘못 입력한 것으로 본다 (분) */
const MAX_DIFF_MINUTES = 60;
const DAY_MINUTES = 24 * 60;

export interface MovieEndTime {
  title: string;
  showCount: number;
  /** 가장 이른 회차의 입장시간과 엑셀의 퇴장시간 */
  start: number;
  excelEnd: number;
}

/** 파일에 나온 영화와 첫 회차 (이름순) */
export const listEndTimes = (shows: ShowDTO[]): MovieEndTime[] => {
  const movies = new Map<string, MovieEndTime>();
  for (const { movie, start, end } of shows) {
    const found = movies.get(movie);
    const isFirst = !found || start < found.start;
    movies.set(movie, {
      title: movie,
      showCount: (found?.showCount ?? 0) + 1,
      start: isFirst ? start : found.start,
      excelEnd: isFirst ? end : found.excelEnd,
    });
  }
  return [...movies.values()].sort((a, b) => a.title.localeCompare(b.title, 'ko'));
};

/** 종료시간을 수정한 영화는 모든 회차의 퇴장시간을 입장시간 + 실제 상영시간으로 바꾼다 */
export const applyDurations = (
  shows: ShowDTO[],
  durations: ReadonlyMap<string, number>,
): ShowDTO[] =>
  shows.map((show) => {
    const minutes = durations.get(show.movie);
    return minutes === undefined ? show : { ...show, end: show.start + minutes };
  });

/** 1545 → '01:45' (시간 입력 칸의 값) */
export const toTimeInput = (minutes: number) => {
  const time = minutes % DAY_MINUTES;
  return `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`;
};

/** 입력한 종료시간으로 실제 상영시간(분)을 구한다. 비었거나 엑셀과 너무 다르면 null */
export const parseDuration = (
  { start, excelEnd }: Pick<MovieEndTime, 'start' | 'excelEnd'>,
  value: string,
): number | null => {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  // 자정을 넘긴 종료시간은 다음 날로 본다
  const time = Number(match[1]) * 60 + Number(match[2]);
  const duration = (((time - start) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  const diff = Math.abs(duration - (excelEnd - start));
  return duration > 0 && diff <= MAX_DIFF_MINUTES ? duration : null;
};

/** 5 → '+5분' */
export const formatDiff = (minutes: number) => `${minutes > 0 ? '+' : ''}${minutes}분`;
