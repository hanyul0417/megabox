import type { ShowDTO } from '../api/dto';

/** 광고는 1회차 시작 몇 분 전에 시작하는지 */
const AD_BEFORE_MINUTES = 20;
/** 표에는 엑셀의 입장시간보다 몇 분 뒤를 시작시간으로 적는지 */
const START_AFTER_MINUTES = 10;

export interface Timetable {
  date: string;
  halls: {
    name: string;
    /** 1회차 광고 시작 시간 (엑셀의 입장시간 기준) */
    adStart: number;
    /** 시작 시간순. 순서가 곧 회차다 */
    shows: { movie: string; isDubbed: boolean; startAt: number }[];
  }[];
  /** 가장 많이 상영하는 관의 회차 수 */
  roundCount: number;
}

/** 상영일별로 상영관 × 회차 표를 만든다 */
export const buildTimetables = (shows: ShowDTO[]): Timetable[] => {
  const dates = [...new Set(shows.map(({ play_date }) => play_date))].sort();

  return dates.map((date) => {
    const dayShows = shows
      .filter(({ play_date }) => play_date === date)
      .sort((a, b) => a.start - b.start);
    const names = [...new Set(dayShows.map(({ hall }) => hall))].sort((a, b) =>
      a.localeCompare(b, 'ko', { numeric: true }),
    );
    const halls = names.map((name) => {
      const hallShows = dayShows.filter(({ hall }) => hall === name);
      return {
        name,
        adStart: hallShows[0].start - AD_BEFORE_MINUTES,
        shows: hallShows.map(({ movie, is_dubbed, start }) => ({
          movie,
          isDubbed: is_dubbed,
          startAt: start + START_AFTER_MINUTES,
        })),
      };
    });
    return { date, halls, roundCount: Math.max(...halls.map((hall) => hall.shows.length)) };
  });
};
