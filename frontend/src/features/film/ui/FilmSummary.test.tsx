import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { getFilms, saveFilm } from '../api/service';

import FilmSummary from './FilmSummary';

vi.mock('../api/service');

// jsdom 에 없어서 수정 창의 스위치가 그려지지 않는다
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

it('영화를 누르면 수정 창이 열리고 저장하면 닫힌다', async () => {
  vi.mocked(getFilms).mockResolvedValue({
    hall_count: 4,
    distributors: [],
    films: [
      {
        id: 7,
        release_date: '2027-01-20',
        title: '테스트 영화',
        file_title: '',
        kind: '',
        rating: '',
        running_seconds: null,
        ending_seconds: null,
        minus_minutes: null,
        halls: [1],
        sound: '5.0',
        screen_format: '',
        cookie_count: null,
        has_kdm: false,
        kdm_start: null,
        kdm_end: null,
        memo: '',
        distributor: '',
        settlement: '',
        settlement_day: 0,
        week_day: 0,
        ended_on: null,
        is_weekly: false,
        weeks: [],
      },
    ],
  });
  vi.mocked(saveFilm).mockResolvedValue(undefined);

  render(
    <QueryClientProvider client={new QueryClient()}>
      <FilmSummary />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: '테스트 영화 수정' }));
  fireEvent.change(await screen.findByDisplayValue('테스트 영화'), {
    target: { value: '바뀐 영화' },
  });
  fireEvent.click(screen.getByText('수정', { selector: 'button' }));

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const [{ id, data }] = vi.mocked(saveFilm).mock.calls[0];
  expect(id).toBe(7);
  expect(data).toMatchObject({ title: '바뀐 영화', halls: [1] });
});
