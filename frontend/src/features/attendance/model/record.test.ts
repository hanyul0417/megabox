import { describe, expect, it } from 'vitest';

import {
  formatHours,
  getFormError,
  getWorkMinutes,
  groupByDay,
  groupByEmployee,
  needsCheck,
  toForm,
  toRequest,
} from './record';

import type { AttendanceRecordDTO } from '../api/dto';

const RECORD: AttendanceRecordDTO = {
  user_id: 1,
  user_name: '김크루',
  position: '크루',
  work_date: '2027-01-02',
  check_in: '18:03:41',
  break_start: '21:00:10',
  break_end: '21:30:20',
  check_out: '01:15:05',
  total_work_hours: 6.68,
  day_hours: 3.43,
  night_hours: 3.25,
  break_warning: null,
  note: null,
};

describe('입력', () => {
  it('고치지 않은 시각은 초까지 그대로 보낸다', () => {
    const form = { ...toForm(RECORD), check_out: '01:30', note: ' 연장 ' };
    expect(toRequest(form, RECORD)).toEqual({
      check_in: '18:03:41',
      break_start: '21:00:10',
      break_end: '21:30:20',
      check_out: '01:30',
      note: '연장',
    });
    expect(toRequest({ ...form, check_out: '' }, RECORD).check_out).toBeNull();
  });

  it('자정을 넘긴 근무에서 휴식을 뺀 시간을 계산한다', () => {
    expect(getWorkMinutes(toForm(RECORD))).toEqual({ work: 402, rest: 30 });
    expect(getWorkMinutes({ ...toForm(RECORD), check_out: '' })).toBeNull();
  });

  it('빠진 시각이 있으면 이유를 알려준다', () => {
    const form = toForm(RECORD);
    expect(getFormError(form)).toBeNull();
    expect(getFormError({ ...form, check_in: '' })).toContain('출근');
    expect(getFormError({ ...form, break_start: '' })).toContain('휴식 시작');
    expect(getFormError({ ...form, break_end: '' })).toContain('휴식 종료');
    // 아직 쉬는 중인 기록은 비고를 고칠 수 있어야 한다
    expect(getFormError({ ...form, break_end: '', check_out: '' })).toBeNull();
  });
});

it('퇴근 누락은 다음 날 오전 6시부터 확인 필요로 본다', () => {
  const working = { ...RECORD, check_out: null };
  expect(needsCheck(working, new Date(2027, 0, 3, 5, 59))).toBe(false);
  expect(needsCheck(working, new Date(2027, 0, 3, 6, 0))).toBe(true);
  expect(needsCheck(RECORD, new Date(2027, 0, 9))).toBe(false);
});

it('직원은 직급과 입사일순, 날짜는 최근순으로 묶는다', () => {
  const records = [
    RECORD,
    { ...RECORD, user_id: 2, user_name: '박크루' },
    { ...RECORD, user_id: 3, user_name: '이리더', position: '리더', work_date: '2027-01-03' },
  ];
  const employees = [
    { id: 1, name: '김크루', position: '크루', hire_date: '2026-05-01', is_active: true },
    { id: 2, name: '박크루', position: '크루', hire_date: '2025-05-01', is_active: true },
  ];
  expect(groupByEmployee(records, employees).map(({ title }) => title)).toEqual([
    '이리더',
    '박크루',
    '김크루',
  ]);
  expect(groupByDay(records).map(({ key, records: items }) => [key, items.length])).toEqual([
    ['2027-01-03', 1],
    ['2027-01-02', 2],
  ]);
});

it('근무시간을 반올림해 버리지 않는다', () => {
  expect([7.25, 8, 0.1 + 0.2].map(formatHours)).toEqual(['7.25시간', '8시간', '0.3시간']);
});
