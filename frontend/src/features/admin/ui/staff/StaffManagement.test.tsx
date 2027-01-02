import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import * as service from '../../api/service';

import StaffManagement from './StaffManagement';

import type { AdminUserDTO } from '../../api/dto';

vi.mock('../../api/service');
vi.setConfig({ testTimeout: 30000 });
configure({ asyncUtilTimeout: 10000 });

const USER: AdminUserDTO = {
  id: 1,
  username: 'crew1',
  name: '김크루',
  position: '크루',
  gender: '여',
  phone: '010-1111-2222',
  hire_date: '2025-03-01',
  is_active: true,
  status: 'approved',
  wage: 10320,
  annual_leave_hours: 5.5,
  employment_reported: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(service.getAdminUsers).mockResolvedValue([
    USER,
    { ...USER, id: 2, name: '박크루', hire_date: '2026-01-01' },
    { ...USER, id: 3, name: '이퇴사', is_active: false },
  ]);
  vi.mocked(service.getDeletedUsers).mockResolvedValue({ total: 0, items: [] });
  vi.mocked(service.getBroadcastContacts).mockResolvedValue([
    { id: 2, name: '박크루', position: '크루' },
  ]);
  vi.mocked(service.updateAdminUser).mockResolvedValue(USER);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <StaffManagement />
    </QueryClientProvider>,
  );
});

it('직원을 골라 그 자리에서 고치면 바뀐 항목만 저장한다', async () => {
  const list = await screen.findByRole('navigation', { name: '직원' });
  expect(within(list).queryByText('이퇴사')).toBeNull();
  fireEvent.click(within(list).getByText('박크루'));

  fireEvent.click(screen.getByLabelText('근무·급여 수정'));
  fireEvent.change(screen.getByLabelText('시급'), { target: { value: '11000' } });
  fireEvent.click(screen.getByText('저장'));

  await waitFor(() => expect(service.updateAdminUser).toHaveBeenCalledWith(2, { wage: 11000 }));
  // 저장하면 다시 보기 화면으로 돌아온다
  await screen.findByLabelText('근무·급여 수정');
});

it('고정 휴무를 요일별로 정한다', async () => {
  fireEvent.click(await screen.findByLabelText('고정 휴무 수정'));
  const day = (name: string) => within(screen.getByRole('group', { name }));
  fireEvent.click(day('월요일').getByText('종일 불가'));
  fireEvent.click(day('일요일').getByText('시간대 불가'));
  fireEvent.click(screen.getByText('저장'));

  await waitFor(() =>
    expect(service.updateAdminUser).toHaveBeenCalledWith(1, {
      unavailable_times: {
        '0': { all_day: false, slots: [{ start: '09:00', end: '18:00' }] },
        '1': { all_day: true, slots: [] },
      },
    }),
  );
});

it('알림을 받을 수 있는 직원에게만 알림 버튼을 보여준다', async () => {
  const list = await screen.findByRole('navigation', { name: '직원' });
  expect(screen.queryByText('알림 보내기')).toBeNull();
  fireEvent.click(within(list).getByText('박크루'));
  fireEvent.click(await screen.findByText('알림 보내기'));
  fireEvent.change(screen.getByLabelText('제목'), { target: { value: '안내' } });
  fireEvent.change(screen.getByLabelText('내용'), { target: { value: '내일 확인' } });
  vi.mocked(service.sendAdminBroadcast).mockResolvedValue({ recipient_count: 1 });
  fireEvent.click(screen.getByText('보내기'));
  await waitFor(() =>
    expect(service.sendAdminBroadcast).toHaveBeenCalledWith({
      target: 'user',
      user_id: 2,
      title: '안내',
      content: '내일 확인',
    }),
  );
});
