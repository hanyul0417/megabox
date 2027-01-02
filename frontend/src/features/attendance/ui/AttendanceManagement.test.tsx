import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';

import * as service from '../api/service';

import AttendanceManagement from './AttendanceManagement';

import type { AttendanceRecordDTO } from '../api/dto';

vi.mock('../api/service');
// PC 가 바쁠 때 시간 초과로 실패하지 않게 한다
vi.setConfig({ testTimeout: 30000 });
configure({ asyncUtilTimeout: 10000 });

const RECORD: AttendanceRecordDTO = {
  user_id: 1,
  user_name: '김크루',
  position: '크루',
  work_date: '2026-12-01',
  check_in: '09:00:30',
  break_start: null,
  break_end: null,
  check_out: '12:00:00',
  total_work_hours: 2.98,
  day_hours: 2.98,
  night_hours: 0,
  break_warning: null,
  note: null,
};

const renderScreen = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/?month=2026-12']}>
        <AttendanceManagement />
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(service.getAttendance).mockResolvedValue([
    RECORD,
    { ...RECORD, user_id: 2, user_name: '박크루', work_date: '2026-12-02', check_out: null },
  ]);
  vi.mocked(service.getEmployees).mockResolvedValue({
    items: [{ id: 1, name: '김크루', position: '크루', is_active: true }],
  });
  vi.mocked(service.getRoundingHistory).mockResolvedValue(null);
});

it('이미 기록이 있는 날에는 덮어쓰지 않고 기존 기록을 고친다', async () => {
  vi.mocked(service.updateAttendance).mockResolvedValue(RECORD);
  renderScreen();
  await screen.findByLabelText('김크루 12.1 (화) 수정');

  // 고른 직원과 그 달 1일이 미리 들어가며, 그날은 이미 기록이 있다
  fireEvent.click(screen.getByText('기록 추가'));
  fireEvent.click(await screen.findByText('기존 기록 수정'));
  fireEvent.change(await screen.findByLabelText('비고'), { target: { value: '확인함' } });
  fireEvent.click(screen.getByText('저장'));

  await waitFor(() =>
    expect(service.updateAttendance).toHaveBeenCalledWith(1, '2026-12-01', {
      check_in: '09:00:30',
      break_start: null,
      break_end: null,
      check_out: '12:00:00',
      note: '확인함',
    }),
  );
  expect(service.createAttendance).not.toHaveBeenCalled();
});

it('기록이 없는 날에는 새로 추가한다', async () => {
  vi.mocked(service.createAttendance).mockResolvedValue(RECORD);
  renderScreen();
  await screen.findByLabelText('김크루 12.1 (화) 수정');
  fireEvent.click(screen.getByText('기록 추가'));
  fireEvent.change(screen.getByLabelText('날짜', { selector: 'input' }), {
    target: { value: '2026-12-05' },
  });
  fireEvent.change(screen.getByLabelText('출근'), { target: { value: '22:00' } });
  fireEvent.change(screen.getByLabelText('퇴근'), { target: { value: '01:30' } });
  expect(screen.getByText('3시간 30분')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByText('저장')).toBeEnabled());
  fireEvent.click(screen.getByText('저장'));
  await waitFor(() =>
    expect(service.createAttendance).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: 1, work_date: '2026-12-05', check_out: '01:30' }),
    ),
  );
});

it('고른 날짜에 같은 시각으로 등록하고, 이미 기록이 있는 날은 건너뛴다', async () => {
  vi.mocked(service.createAttendance).mockResolvedValue(RECORD);
  renderScreen();
  await screen.findByLabelText('김크루 12.1 (화) 수정');
  fireEvent.click(screen.getByText('일괄 등록'));
  expect(screen.getByLabelText('12.1 (화) 기록 있음')).toBeDisabled();
  for (const [label, value] of [
    ['출근', '09:00'],
    ['퇴근', '15:00'],
    ['휴식 시작', '12:00'],
    ['휴식 종료', '12:30'],
  ]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByLabelText('화요일 모두 선택'));
  fireEvent.click(screen.getByLabelText('12.3 (목)'));
  fireEvent.click(screen.getByLabelText('12.29 (화)'));
  await waitFor(() => expect(screen.getByText('4일 등록')).toBeEnabled());
  fireEvent.click(screen.getByText('4일 등록'));

  await waitFor(() => expect(screen.queryByText('2026년 12월 일괄 등록')).toBeNull());
  const calls = vi.mocked(service.createAttendance).mock.calls.map(([data]) => data);
  expect(calls.map(({ work_date }) => work_date)).toEqual([
    '2026-12-03',
    '2026-12-08',
    '2026-12-15',
    '2026-12-22',
  ]);
  expect(calls[3]).toEqual({
    user_id: 1,
    work_date: '2026-12-22',
    check_in: '09:00',
    check_out: '15:00',
    break_start: '12:00',
    break_end: '12:30',
    note: null,
  });
});

it('일괄 등록이 중간에 실패하면 멈추고 창을 열어 둔다', async () => {
  vi.mocked(service.createAttendance)
    .mockResolvedValueOnce(RECORD)
    .mockRejectedValueOnce(new Error('실패'));
  renderScreen();
  await screen.findByLabelText('김크루 12.1 (화) 수정');
  fireEvent.click(screen.getByText('일괄 등록'));
  fireEvent.change(screen.getByLabelText('출근'), { target: { value: '09:00' } });
  fireEvent.click(screen.getByLabelText('목요일 모두 선택'));
  await waitFor(() => expect(screen.getByText('5일 등록')).toBeEnabled());
  fireEvent.click(screen.getByText('5일 등록'));

  await waitFor(() => expect(service.createAttendance).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.getByText('5일 등록')).toBeEnabled());
  expect(service.createAttendance).toHaveBeenCalledTimes(2);
});

it('기록이 없는 직원도 골라서 등록할 수 있다', async () => {
  vi.mocked(service.getAttendance).mockResolvedValue([]);
  renderScreen();
  expect(await screen.findByText(/김크루님은 이 달의 출퇴근 기록이 없습니다/)).toBeInTheDocument();
});

it('선택한 기록만 차례로 지우고, 중간에 실패하면 남은 것은 지우지 않는다', async () => {
  vi.mocked(service.getAttendance).mockResolvedValue(
    ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((work_date) => ({
      ...RECORD,
      work_date,
    })),
  );
  vi.mocked(service.deleteAttendance)
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error('실패'));
  renderScreen();
  fireEvent.click(await screen.findByLabelText('모두 선택'));
  expect(screen.getByText('4건 선택')).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('김크루 12.2 (수) 선택'));
  fireEvent.click(screen.getByText('선택 삭제'));
  expect(screen.getByText('근태 기록 3건을 삭제하시겠습니까?')).toBeInTheDocument();
  expect(service.deleteAttendance).not.toHaveBeenCalled();

  fireEvent.click(screen.getByText('삭제'));
  await waitFor(() => expect(screen.queryByText(/삭제하시겠습니까/)).toBeNull());
  expect(
    vi.mocked(service.deleteAttendance).mock.calls.map(([{ work_date }]) => work_date),
  ).toEqual(['2026-12-01', '2026-12-03']);
});

it('확인 필요에는 퇴근이 빠진 기록만 모은다', async () => {
  renderScreen();
  await screen.findByLabelText('김크루 12.1 (화) 수정');
  fireEvent.click(screen.getByText('확인 필요'));
  expect(screen.getByText('퇴근 누락')).toBeInTheDocument();
  expect(screen.getByLabelText('박크루 12.2 (수) 수정')).toBeInTheDocument();
  expect(screen.queryByLabelText('김크루 12.1 (화) 수정')).toBeNull();
});
