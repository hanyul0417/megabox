import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import LateSetting from './LateSetting';

import { apiClient } from '@/shared/api/apiClients';

vi.mock('@/shared/api/apiClients', () => ({ apiClient: { get: vi.fn(), put: vi.fn() } }));
// PC 가 바쁠 때 시간 초과로 실패하지 않게 한다
vi.setConfig({ testTimeout: 15000 });

it('1~60분만 저장하고, 저장하면 바뀐 기준을 보여준다', async () => {
  vi.mocked(apiClient.get).mockResolvedValue({ late_from_minutes: 1 });
  vi.mocked(apiClient.put).mockResolvedValue({ late_from_minutes: 5 });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LateSetting />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByText('지각 기준 1분'));
  const input = screen.getByLabelText('지각으로 보는 시간');
  const save = screen.getByText('저장');
  for (const value of ['', '0', '61', '1.5', '1']) {
    fireEvent.change(input, { target: { value } });
    expect(save).toBeDisabled();
  }
  fireEvent.change(input, { target: { value: '5' } });
  expect(screen.getByText('4분까지는 지각으로 표시하지 않습니다.')).toBeInTheDocument();

  vi.mocked(apiClient.get).mockResolvedValue({ late_from_minutes: 5 });
  fireEvent.click(save);
  expect(await screen.findByText('지각 기준 5분')).toBeInTheDocument();
  expect(vi.mocked(apiClient.put).mock.calls[0][0]).toMatchObject({
    data: { late_from_minutes: 5 },
  });
  await waitFor(() => expect(screen.queryByLabelText('지각으로 보는 시간')).toBeNull());
});
