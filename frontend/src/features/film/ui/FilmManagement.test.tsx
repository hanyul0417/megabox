import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import * as service from '../api/service';

import FilmManagement from './FilmManagement';

import type { FilmDTO } from '../api/dto';

vi.mock('../api/service');
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
vi.setConfig({ testTimeout: 30000 });
configure({ asyncUtilTimeout: 10000 });

const FILM: FilmDTO = {
  id: 1,
  release_date: '2026-12-30',
  title: '첫 영화',
  file_title: '',
  kind: '2D',
  rating: '',
  running_seconds: null,
  ending_seconds: null,
  minus_minutes: null,
  halls: [],
  sound: '5.0',
  screen_format: '',
  cookie_count: null,
  has_kdm: false,
  kdm_start: null,
  kdm_end: null,
  memo: '',
  distributor: 'CJ',
  settlement: '',
  settlement_day: 0,
  week_day: 1,
  ended_on: null,
  is_weekly: true,
  weeks: [
    { start: '2026-12-29', done: true },
    { start: '2027-01-05', done: false },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(service.getFilms).mockResolvedValue({
    hall_count: 4,
    films: [
      FILM,
      { ...FILM, id: 2, title: '둘째 영화', distributor: '', is_weekly: false, weeks: [] },
      { ...FILM, id: 3, title: '끝난 영화', ended_on: '2027-01-02' },
    ],
    distributors: [
      {
        name: 'CJ',
        settlement: 'weekly',
        settlement_day: 1,
        bank: '국민은행',
        account_number: '1-2',
        manager: '담당',
        email: '',
        phone: '02-1',
      },
    ],
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FilmManagement />
    </QueryClientProvider>,
  );
});

it('체크한 영화에 배급사를 지정하고, 걸러진 영화는 선택에서 뺀다', async () => {
  fireEvent.click(await screen.findByLabelText('전체 선택'));
  expect(screen.getByText('2편 선택')).toBeTruthy();
  fireEvent.click(screen.getByText('주정산만'));
  expect(screen.getByText('1편 선택')).toBeTruthy();

  fireEvent.click(screen.getByText('배급사 지정'));
  fireEvent.change(within(screen.getByRole('dialog')).getByLabelText('배급사'), {
    target: { value: 'CJ' },
  });
  fireEvent.click(screen.getByText('지정'));
  await waitFor(() =>
    expect(vi.mocked(service.updateFilms).mock.calls[0][0]).toEqual({
      ids: [1],
      distributor: 'CJ',
    }),
  );
  await waitFor(() => expect(screen.queryByText('1편 선택')).toBeNull());
});

it('체크한 영화만 삭제한다', async () => {
  fireEvent.click(await screen.findByLabelText('둘째 영화 선택'));
  fireEvent.click(screen.getByText('삭제'));
  fireEvent.click(within(screen.getByRole('dialog')).getByText('삭제'));
  await waitFor(() => expect(vi.mocked(service.deleteFilms).mock.calls[0][0]).toEqual([2]));
});

it('끝난 영화는 상영 종료 탭에서 보고 되돌린다', async () => {
  await screen.findByText('첫 영화');
  expect(screen.queryByText('끝난 영화')).toBeNull();
  fireEvent.click(screen.getByText('상영 종료'));
  fireEvent.click(screen.getByLabelText('끝난 영화 선택'));
  fireEvent.click(screen.getByText('다시 상영 중으로'));
  await waitFor(() =>
    expect(vi.mocked(service.updateFilms).mock.calls[0][0]).toEqual({ ids: [3], ended_on: null }),
  );
});

it('주정산을 주마다 체크하고, 배급사 정보를 본다', async () => {
  fireEvent.click(await screen.findByLabelText('첫 영화 주정산 1주 남음'));
  fireEvent.click(screen.getByLabelText(/1월 5일 ~ 1월 11일/));
  await waitFor(() =>
    expect(vi.mocked(service.updateSettlements).mock.calls[0][0]).toEqual({
      filmId: 1,
      weeks: ['2027-01-05'],
      done: true,
    }),
  );
  fireEvent.click(screen.getAllByText('닫기')[0]);
  fireEvent.click(await screen.findByLabelText('CJ 배급사 정보'));
  expect(await screen.findByText('국민은행 1-2')).toBeTruthy();
  expect(screen.getByText('주정산 (화~월)')).toBeTruthy();
});
