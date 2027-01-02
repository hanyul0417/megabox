import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { format } from 'date-fns';
import { beforeEach, expect, it, vi } from 'vitest';

import * as service from '../../api/service';

import UniformManagement from './UniformManagement';

import type { UniformStockDTO, UniformWithUserDTO } from '../../api/dto';

vi.mock('../../api/service');
vi.setConfig({ testTimeout: 30000 });
configure({ asyncUtilTimeout: 10000 });

const STOCK: UniformStockDTO[] = ['100', '105'].map((size) => ({
  item_key: `top_체크_남_${size}`,
  item: 'top',
  category: '긴팔',
  variant: `체크 남 ${size}`,
  style: '체크',
  size,
  quantity: 3,
  issued: size === '100' ? 1 : 0,
  remaining: size === '100' ? 2 : 3,
}));

const USER: UniformWithUserDTO = {
  user_id: 1,
  name: '김크루',
  position: '크루',
  is_active: true,
  holdings: [],
  returns: [],
};
const LEFT: UniformWithUserDTO = {
  ...USER,
  user_id: 2,
  name: '이퇴사',
  is_active: false,
  holdings: [{ item: 'top', label: '긴팔', style: '체크', size: '100', issued_on: '2026-05-01' }],
};
const today = format(new Date(), 'yyyy-MM-dd');

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(service.getUniformStock).mockResolvedValue(STOCK);
  vi.mocked(service.getUniforms).mockResolvedValue([USER, LEFT]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <UniformManagement />
    </QueryClientProvider>,
  );
});

it('사이즈를 버튼으로 골라 지급한다', async () => {
  vi.mocked(service.issueUniform).mockResolvedValue(USER);
  fireEvent.click(await screen.findByText('지급'));
  fireEvent.click(within(screen.getByRole('group', { name: '긴팔 체크 남' })).getByText('105'));
  fireEvent.click(screen.getByText('지급하기'));
  await waitFor(() =>
    expect(vi.mocked(service.issueUniform).mock.calls[0][0]).toEqual({
      userId: 1,
      data: { item_key: 'top_체크_남_105', issued_on: today },
    }),
  );
});

it('반납하지 않은 퇴사자를 알리고 반납을 기록한다', async () => {
  vi.mocked(service.returnUniform).mockResolvedValue({ ...LEFT, holdings: [] });
  fireEvent.click(await screen.findByText('미반납 1개'));
  fireEvent.click(screen.getByText('반납'));
  fireEvent.click(screen.getByText('반납하기'));
  await waitFor(() =>
    expect(vi.mocked(service.returnUniform).mock.calls[0][0]).toEqual({
      userId: 2,
      item: 'top',
      returnedOn: today,
    }),
  );
});

it('재고는 고친 칸만 한 번에 저장한다', async () => {
  vi.mocked(service.updateUniformStock).mockResolvedValue(STOCK);
  await screen.findByText('지급');
  fireEvent.click(screen.getByText('재고'));
  fireEvent.change(screen.getByLabelText(/긴팔 체크 남.*105/), { target: { value: '7' } });
  fireEvent.click(screen.getByText('1개 저장'));
  await waitFor(() =>
    expect(vi.mocked(service.updateUniformStock).mock.calls[0][0]).toEqual([
      { item_key: 'top_체크_남_105', quantity: 7 },
    ]),
  );
});
