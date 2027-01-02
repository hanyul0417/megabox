import { describe, expect, it } from 'vitest';

import {
  formatTenure,
  getFixedDayoffs,
  getStaffWarnings,
  splitStaff,
  toUnavailableTimes,
} from './staff';
import {
  formatField,
  formatInput,
  getChanges,
  maskSsn,
  toDraft,
  validateDraft,
  WORK_FIELDS,
  CONTACT_FIELDS,
  PROFILE_FIELDS,
} from './staffField';

import type { AdminUserDTO } from '../api/dto';

const USER: AdminUserDTO = {
  id: 1,
  username: 'crew1',
  name: '김크루',
  position: '크루',
  gender: '여',
  phone: '010-1111-2222',
  email: 'a@b.com',
  hire_date: '2025-03-01',
  is_active: true,
  status: 'approved',
  wage: 0,
  annual_leave_hours: 5.5,
  employment_reported: true,
  insure_hire_month: false,
  weekend_dayoff_limit: null,
};
const TODAY = new Date(2027, 0, 2);

describe('직원 목록', () => {
  it('직급과 입사 순서로 나누고 가입 대기와 시스템 계정은 뺀다', () => {
    const { working, left } = splitStaff([
      USER,
      { ...USER, id: 2, position: '리더', hire_date: undefined },
      { ...USER, id: 3, hire_date: '2024-01-01' },
      { ...USER, id: 4, status: 'pending' },
      { ...USER, id: 5, position: '시스템' },
      { ...USER, id: 6, is_active: false },
    ]);
    expect(working.map(({ id }) => id)).toEqual([2, 3, 1]);
    expect(left.map(({ id }) => id)).toEqual([6]);
  });

  it('보건증과 입사신고를 알린다', () => {
    const warn = (change: Partial<AdminUserDTO>) => getStaffWarnings({ ...USER, ...change }, TODAY);
    expect(warn({ health_cert_expire: '2027-01-01' })).toEqual(['보건증 만료']);
    expect(warn({ health_cert_expire: '2027-01-02' })).toEqual(['보건증 0일 남음']);
    expect(warn({ health_cert_expire: '2027-02-02' })).toEqual([]);
    expect(warn({ employment_reported: false })).toEqual(['입사신고 전']);
    expect(warn({ employment_reported: false, is_active: false })).toEqual([]);
  });

  it('근속 기간을 적는다', () => {
    expect(formatTenure('2025-01-02', TODAY)).toBe('2년');
    expect(formatTenure('2025-12-01', TODAY)).toBe('1년 1개월');
    expect(formatTenure('2026-12-20', TODAY)).toBe('1개월 미만');
  });
});

describe('고정 휴무', () => {
  it('요일만 있는 예전 직원도 종일 불가로 읽는다', () => {
    const days = getFixedDayoffs({ ...USER, unavailable_days: [0, 3] });
    expect(toUnavailableTimes(days)).toEqual({
      '0': { all_day: true, slots: [] },
      '3': { all_day: true, slots: [] },
    });
  });

  it('제한이 없는 요일은 저장하지 않는다', () => {
    const slots = [{ start: '09:00', end: '12:00' }];
    const days = getFixedDayoffs({
      ...USER,
      unavailable_times: { '1': { all_day: false, slots }, '2': { all_day: false, slots: [] } },
    });
    expect(toUnavailableTimes(days)).toEqual({ '1': { all_day: false, slots } });
  });
});

describe('직원 정보 수정', () => {
  const change = (fields: typeof WORK_FIELDS, values: Record<string, string>) =>
    getChanges(USER, fields, { ...toDraft(USER, fields), ...values });

  it('바뀐 항목만 알맞은 모양으로 보낸다', () => {
    expect(change(WORK_FIELDS, {})).toEqual({});
    expect(
      change(WORK_FIELDS, {
        wage: '11000',
        is_active: 'false',
        hire_date: '',
        weekend_dayoff_limit: '0',
      }),
    ).toEqual({ wage: 11000, is_active: false, hire_date: null, weekend_dayoff_limit: 0 });
  });

  it('비운 항목은 지운다', () => {
    expect(change(CONTACT_FIELDS, { email: ' ', phone: '' })).toEqual({ email: null, phone: null });
  });

  it('잘못된 값을 막는다', () => {
    const check = (fields: typeof WORK_FIELDS, values: Record<string, string>) =>
      validateDraft(fields, { ...toDraft(USER, fields), ...values });
    expect(check(PROFILE_FIELDS, {})).toBeNull();
    expect(check(WORK_FIELDS, {})).toBeNull();
    expect(check(PROFILE_FIELDS, { name: '' })).toMatch('이름');
    expect(check(PROFILE_FIELDS, { ssn: '900101-123' })).toMatch('13자리');
    expect(check(CONTACT_FIELDS, { email: 'abc' })).toMatch('이메일');
    expect(check(WORK_FIELDS, { wage: '-1' })).toMatch('시급');
    expect(check(WORK_FIELDS, { wage: '10.5' })).toMatch('소수점');
    expect(check(WORK_FIELDS, { annual_leave_hours: '5.25' })).toBeNull();
  });

  it('하이픈을 넣고, 보여줄 때는 읽기 쉽게 바꾼다', () => {
    expect(formatInput('phone', '01012345678')).toBe('010-1234-5678');
    expect(formatInput('ssn', '9001011234567')).toBe('900101-1234567');
    expect(maskSsn('900101-1234567')).toBe('900101-1******');
    expect(maskSsn('9001011234567')).toBe('900101-1******');
    const show = (key: string, user: Partial<AdminUserDTO> = {}) =>
      formatField({ ...USER, ...user }, WORK_FIELDS.find((field) => field.key === key)!);
    expect(show('wage')).toBe('미설정');
    expect(show('wage', { wage: 11000 })).toBe('11,000원');
    expect(show('weekend_dayoff_limit')).toBe('기본값 사용');
    expect(show('weekend_dayoff_limit', { weekend_dayoff_limit: 0 })).toBe('무제한');
    expect(show('is_active')).toBe('재직');
  });
});
