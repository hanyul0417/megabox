import { differenceInCalendarDays, differenceInMonths, parseISO } from 'date-fns';

import type { AdminUserDTO, UnavailableDayConfig, UnavailableTimes } from '../api/dto';

export const POSITIONS = ['크루', '리더', '미화', '관리자'] as const;

// ── 목록 ──────────────────────────────────────────────────

const POSITION_ORDER = ['관리자', '리더', '크루', '미화'];

/** 직급 순서, 같으면 먼저 입사한 순서 (입사일이 없으면 뒤로) */
const compareStaff = (a: AdminUserDTO, b: AdminUserDTO) =>
  POSITION_ORDER.indexOf(a.position) - POSITION_ORDER.indexOf(b.position) ||
  (a.hire_date ?? '9999').localeCompare(b.hire_date ?? '9999') ||
  a.name.localeCompare(b.name, 'ko');

/** 가입 대기·거절은 승인 화면에서, 키오스크 계정은 아예 다루지 않는다 */
export const splitStaff = (users: AdminUserDTO[]) => {
  const staff = users
    .filter(
      ({ status, position }) =>
        status !== 'pending' && status !== 'rejected' && POSITION_ORDER.includes(position),
    )
    .sort(compareStaff);
  return {
    working: staff.filter((user) => user.is_active),
    left: staff.filter((user) => !user.is_active),
  };
};

/** 30일 안에 끝나면 미리 알린다 */
const HEALTH_CERT_WARNING_DAYS = 30;

export const getHealthCertWarning = (expire: string | undefined, today: Date) => {
  if (!expire) return null;
  const days = differenceInCalendarDays(parseISO(expire), today);
  if (days < 0) return '보건증 만료';
  return days <= HEALTH_CERT_WARNING_DAYS ? `보건증 ${days}일 남음` : null;
};

/** 재직 중인 직원에게 확인할 것 */
export const getStaffWarnings = (user: AdminUserDTO, today: Date): string[] =>
  user.is_active
    ? [
        getHealthCertWarning(user.health_cert_expire, today),
        user.position !== '관리자' && !user.employment_reported ? '입사신고 전' : null,
      ].filter((warning) => warning !== null)
    : [];

/** 2년 3개월 */
export const formatTenure = (hireDate: string, until: Date) => {
  const months = differenceInMonths(until, parseISO(hireDate));
  if (months < 1) return '1개월 미만';
  const years = Math.floor(months / 12);
  return [years > 0 && `${years}년`, months % 12 > 0 && `${months % 12}개월`]
    .filter(Boolean)
    .join(' ');
};

// ── 고정 휴무 ─────────────────────────────────────────────

/** 월요일부터 보여준다 (키는 0=일) */
export const WEEK = [
  ['1', '월'],
  ['2', '화'],
  ['3', '수'],
  ['4', '목'],
  ['5', '금'],
  ['6', '토'],
  ['0', '일'],
] as const;

const FREE_DAY: UnavailableDayConfig = { all_day: false, slots: [] };

/** 요일별 근무 불가 시간. 시간대를 정하기 전에 저장한 직원은 요일만 있다 */
export const getFixedDayoffs = ({
  unavailable_times,
  unavailable_days,
}: AdminUserDTO): Record<string, UnavailableDayConfig> =>
  Object.fromEntries(
    WEEK.map(([key]) => [
      key,
      unavailable_times
        ? (unavailable_times[key] ?? FREE_DAY)
        : { all_day: unavailable_days?.includes(Number(key)) ?? false, slots: [] },
    ]),
  );

/** 저장할 모양. 제한이 없는 요일은 뺀다 */
export const toUnavailableTimes = (days: Record<string, UnavailableDayConfig>): UnavailableTimes =>
  Object.fromEntries(
    Object.entries(days).filter(([, { all_day, slots }]) => all_day || slots.length > 0),
  );

export const hasInvalidSlot = (days: Record<string, UnavailableDayConfig>) =>
  Object.values(days).some(
    ({ all_day, slots }) =>
      !all_day && slots.some(({ start, end }) => !start || !end || start === end),
  );
