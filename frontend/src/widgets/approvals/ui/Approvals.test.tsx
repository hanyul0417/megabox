import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';

import Approvals from './Approvals';

import type { DayOffResponse } from '@/features/schedule';

import * as adminService from '@/features/admin/api/service';
import * as scheduleService from '@/features/schedule/api/service';

vi.mock('@/features/admin/api/service');
vi.mock('@/features/schedule/api/service');
vi.setConfig({ testTimeout: 30000 });
configure({ asyncUtilTimeout: 10000 });

const DAYOFF: DayOffResponse = {
  id: 7,
  user_id: 1,
  user_name: '김크루',
  request_date: '2027-01-09',
  reason: '가족 모임',
  status: 'PENDING',
  is_weekend_or_holiday: true,
  processed_by: null,
  reject_reason: null,
  created_at: '2027-01-01T10:00:00',
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(adminService.getPendingUsers).mockResolvedValue({
    total: 1,
    items: [{ id: 3, username: 'new1', name: '이신입' }],
  });
  vi.mocked(scheduleService.getAdminDayOffs).mockResolvedValue([
    DAYOFF,
    { ...DAYOFF, id: 8, user_name: '박크루', status: 'APPROVED' },
  ]);
  vi.mocked(scheduleService.getAdminShiftRequests).mockResolvedValue([]);
  vi.mocked(scheduleService.getAdminFixedDayOffs).mockResolvedValue([]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Approvals />
      </MemoryRouter>
    </QueryClientProvider>,
  );
});

it('가입과 휴무를 한 목록에서 처리한다', async () => {
  fireEvent.click(
    within(await screen.findByRole('group', { name: '이신입 가입' })).getByText('승인'),
  );
  await waitFor(() => expect(adminService.approveUser).toHaveBeenCalledWith(3));
  expect(screen.queryByText('박크루')).toBeNull();

  const dayoff = within(screen.getByRole('group', { name: '김크루 휴무' }));
  await waitFor(() => expect(dayoff.getByText<HTMLButtonElement>('반려').disabled).toBe(false));
  fireEvent.click(dayoff.getByText('반려'));
  const dialog = within(screen.getByRole('dialog'));
  // 휴무는 사유를 적어야 반려할 수 있다
  expect(dialog.getByText<HTMLButtonElement>('반려').disabled).toBe(true);
  fireEvent.change(dialog.getByLabelText('반려 사유'), { target: { value: '인원 부족' } });
  fireEvent.click(dialog.getByText('반려'));
  await waitFor(() => expect(scheduleService.rejectDayOff).toHaveBeenCalledWith(7, '인원 부족'));
});

it('처리한 휴무는 처리 내역에서 찾아 삭제한다', async () => {
  await screen.findByText('이신입');
  fireEvent.click(screen.getByText('처리 내역'));
  fireEvent.click(screen.getByText('휴무 삭제'));
  fireEvent.click(screen.getByText('삭제'));
  await waitFor(() => expect(scheduleService.deleteApprovedDayOff).toHaveBeenCalledWith(8));
});
