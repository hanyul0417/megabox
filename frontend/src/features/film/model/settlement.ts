import type { FilmDistributorDTO, FilmDTO, FilmSettlement, SettlementWeekDTO } from '../api/dto';

import { formatWeekRange, WEEKDAYS } from '@/shared/lib/weekday';

/** '월정산', '주정산 (화~월)' */
export const formatSettlement = (settlement: 'monthly' | 'weekly', startDay: number) =>
  settlement === 'weekly' ? `주정산 (${formatWeekRange(startDay)})` : '월정산';

/** 영화에서 고를 수 있는 정산 방식. 주정산은 시작 요일마다 하나씩 있다 */
export const SETTLEMENT_OPTIONS = [
  { value: 'monthly', label: '월정산', changes: { settlement: 'monthly' } },
  ...WEEKDAYS.map((_, day) => ({
    value: `weekly-${day}`,
    label: formatSettlement('weekly', day),
    changes: { settlement: 'weekly', settlement_day: day },
  })),
] as { value: string; label: string; changes: Partial<SettlementChoice> }[];

interface SettlementChoice {
  settlement: FilmSettlement;
  settlement_day: number;
}

export const getSettlementValue = ({ settlement, settlement_day }: SettlementChoice) =>
  settlement === 'weekly' ? `weekly-${settlement_day}` : settlement;

const DAY = 24 * 60 * 60 * 1000;

/** 경리 > 배급사에 등록된 곳. 직접 적은 이름이면 없다 */
export const findDistributor = (distributors: FilmDistributorDTO[], name: string) => {
  const key = name.trim().toLowerCase();
  return key ? distributors.find((each) => each.name.toLowerCase() === key) : undefined;
};

/** 아직 정산하지 않은 주 */
export const getUnsettledWeeks = ({ weeks }: { weeks: SettlementWeekDTO[] }) =>
  weeks.filter(({ done }) => !done);

const formatDay = (date: Date) => `${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일`;

/** '2026-12-28' → '12월 28일 ~ 1월 3일' */
export const formatWeek = (start: string) => {
  const first = new Date(`${start}T00:00:00Z`);
  return `${formatDay(first)} ~ ${formatDay(new Date(first.getTime() + 6 * DAY))}`;
};

export interface FilmFilter {
  keyword: string;
  isEnded: boolean;
  /** 빈 값이면 전체 */
  distributor: string;
  weeklyOnly: boolean;
}

export const filterFilms = (
  films: FilmDTO[],
  { keyword, isEnded, distributor, weeklyOnly }: FilmFilter,
) => {
  const text = keyword.trim().toLowerCase();
  return films.filter(
    (film) =>
      (film.ended_on !== null) === isEnded &&
      (!distributor || film.distributor === distributor) &&
      (!weeklyOnly || film.is_weekly) &&
      `${film.title}\n${film.file_title}\n${film.distributor}`.toLowerCase().includes(text),
  );
};

/** 대시보드에 보여줄 영화. 상영이 끝나도 정산이 남았으면 계속 보여준다 */
export const isOnDashboard = (film: FilmDTO) =>
  film.ended_on === null || getUnsettledWeeks(film).length > 0;
