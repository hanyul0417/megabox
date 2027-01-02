import { expect, it } from 'vitest';

import {
  filterFilms,
  findDistributor,
  formatSettlement,
  formatWeek,
  getSettlementValue,
  isOnDashboard,
  SETTLEMENT_OPTIONS,
} from './settlement';

import type { FilmDistributorDTO, FilmDTO } from '../api/dto';

const film = (id: number, changes: Partial<FilmDTO>) =>
  ({
    id,
    title: `영화${id}`,
    file_title: '',
    distributor: '',
    ended_on: null,
    is_weekly: false,
    weeks: [],
    ...changes,
  }) as unknown as FilmDTO;

it('시작 요일부터 일주일을 적는다', () => {
  expect(formatSettlement('weekly', 0)).toBe('주정산 (월~일)');
  expect(formatSettlement('weekly', 1)).toBe('주정산 (화~월)');
  expect(formatSettlement('monthly', 1)).toBe('월정산');
  const value = getSettlementValue({ settlement: 'weekly', settlement_day: 1 });
  expect(SETTLEMENT_OPTIONS.find((option) => option.value === value)?.changes).toEqual({
    settlement: 'weekly',
    settlement_day: 1,
  });
  expect(formatWeek('2026-12-28')).toBe('12월 28일 ~ 1월 3일');
});

it('배급사를 대소문자 구분 없이 찾고, 비어 있으면 찾지 않는다', () => {
  const list = [{ name: 'CJ ENM' }] as FilmDistributorDTO[];
  expect(findDistributor(list, ' cj enm')?.name).toBe('CJ ENM');
  expect(findDistributor(list, '')).toBeUndefined();
});

it('상영 상태, 배급사, 주정산, 검색어로 거른다', () => {
  const films = [
    film(1, { distributor: 'CJ', is_weekly: true }),
    film(2, { distributor: '쇼박스' }),
    film(3, { distributor: 'CJ', ended_on: '2027-01-01' }),
  ];
  const ids = (changes: object) =>
    filterFilms(films, {
      keyword: '',
      isEnded: false,
      distributor: '',
      weeklyOnly: false,
      ...changes,
    }).map(({ id }) => id);
  expect(ids({})).toEqual([1, 2]);
  expect(ids({ isEnded: true })).toEqual([3]);
  expect(ids({ weeklyOnly: true })).toEqual([1]);
  expect(ids({ distributor: '쇼박스' })).toEqual([2]);
  expect(ids({ keyword: 'cj' })).toEqual([1]);
});

it('상영이 끝나도 정산이 남은 영화는 대시보드에 남긴다', () => {
  const ended_on = '2027-01-01';
  const weeks = (done: boolean) => [{ start: '2026-12-28', done }];
  expect(isOnDashboard(film(1, {}))).toBe(true);
  expect(isOnDashboard(film(1, { ended_on, weeks: weeks(false) }))).toBe(true);
  expect(isOnDashboard(film(1, { ended_on, weeks: weeks(true) }))).toBe(false);
});
