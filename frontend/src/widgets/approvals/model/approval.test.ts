import { expect, it } from 'vitest';

import { mergeApprovals } from './approval';

import type { DayOffResponse, ShiftRequestResponse } from '@/features/schedule';

const DAYOFF: DayOffResponse = {
  id: 1,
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

const SHIFT: ShiftRequestResponse = {
  id: 1,
  type: 'EXCHANGE',
  requester_id: 1,
  requester_name: '김크루',
  requester_schedule_id: 1,
  requester_work_date: '2027-01-04',
  requester_start_time: '09:00:00',
  requester_end_time: '15:00:00',
  target_user_id: 2,
  target_user_name: '박크루',
  target_schedule_id: 2,
  target_work_date: '2027-01-05',
  target_start_time: '14:00:00',
  target_end_time: '20:00:00',
  status: 'PENDING',
  note: null,
  reject_reason: null,
  created_at: '2027-01-02T10:00:00',
};

it('종류가 다른 신청을 최근 순서로 한 목록에 모은다', () => {
  const approvals = mergeApprovals({
    users: [
      { id: 1, username: 'new1', name: '이신입', terms_agreed_at: '2027-01-03T09:00:00' },
      { id: 2, username: 'new2', name: '최신입' },
    ],
    dayoffs: [DAYOFF],
    shifts: [
      SHIFT,
      {
        ...SHIFT,
        id: 2,
        type: 'SUBSTITUTE',
        target_work_date: null,
        created_at: '2026-12-30T10:00:00',
      },
    ],
    fixedDayoffs: [
      {
        id: 1,
        user_id: 1,
        user_name: '김크루',
        requested_days: [0, 1],
        reason: null,
        status: 'PENDING',
        processed_by: null,
        reject_reason: null,
        created_at: '2026-12-31T10:00:00',
      },
    ],
  });

  expect(approvals.map(({ key, summary }) => [key, summary])).toEqual([
    ['signup-1', '아이디 new1'],
    ['shift-1', '1.4 (월) 09:00~15:00 ↔ 박크루 1.5 (화) 14:00~20:00'],
    ['dayoff-1', '1.9 (토)'],
    ['fixed-1', '매주 월, 일'],
    ['shift-2', '1.4 (월) 09:00~15:00 → 박크루'],
    ['signup-2', '아이디 new2'],
  ]);
});
