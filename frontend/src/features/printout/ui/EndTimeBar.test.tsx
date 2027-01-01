import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { saveMovieDuration } from '../api/service';

import EndTimeBar from './EndTimeBar';

import type { ShowDTO } from '../api/dto';

vi.mock('../api/service');
// PC 가 바쁠 때 시간 초과로 실패하지 않게 한다
vi.setConfig({ testTimeout: 15000 });

const SHOWS = ['듄', '나'].map((movie) => ({ movie, start: 510, end: 670 }) as ShowDTO);

it('고친 영화만 저장하고, 엑셀 시간으로 되돌리면 수정을 지운다', async () => {
  vi.mocked(saveMovieDuration).mockResolvedValue(undefined);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EndTimeBar
        shows={SHOWS}
        durations={new Map([['나', 170]])}
        isError={false}
        onRetry={vi.fn()}
      />
    </QueryClientProvider>,
  );
  expect(screen.getByText(/나 \+10분/)).toBeInTheDocument();
  fireEvent.click(screen.getByText('종료시간 수정'));
  const save = screen.getByText('저장');
  expect(save).toBeDisabled();

  const input = screen.getByLabelText('듄 첫 회 종료시간');
  fireEvent.change(input, { target: { value: '08:00' } });
  expect(save).toBeDisabled();
  fireEvent.change(input, { target: { value: '11:15' } });
  fireEvent.click(screen.getAllByText('엑셀 시간으로')[0]);
  fireEvent.click(save);

  await waitFor(() => expect(saveMovieDuration).toHaveBeenCalledTimes(2));
  expect(vi.mocked(saveMovieDuration).mock.calls.map(([change]) => change)).toEqual([
    { title: '나', minutes: null },
    { title: '듄', minutes: 165 },
  ]);
});
