import type { PendingUserDTO } from '@/features/admin/api/dto';
import type {
  DayOffResponse,
  FixedDayOffResponse,
  ShiftRequestResponse,
} from '@/features/schedule';

export const KIND_LABELS = {
  signup: '가입',
  dayoff: '휴무',
  shift: '교대·대타',
  fixed: '고정 휴무',
} as const;

export type ApprovalKind = keyof typeof KIND_LABELS;
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

/** 종류가 다른 신청을 한 목록에 보여주기 위한 모양 */
export interface Approval {
  key: string;
  kind: ApprovalKind;
  id: number;
  name: string;
  /** 종류 표시. 교대와 대타는 구분해서 쓴다 */
  label: string;
  /** 무엇을 신청했는지 */
  summary: string;
  details: string[];
  note: string | null;
  status: ApprovalStatus;
  rejectReason: string | null;
  /** 가입은 신청 시각이 없어 약관에 동의한 시각을 쓴다 */
  requestedAt: string | null;
  /** 달력에 표시할 날짜와 직원 */
  days: { date: string; name: string }[];
}

const DAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 2027-01-04 → 1.4 (월) */
export const formatShortDay = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  return `${month}.${day} (${DAYS[new Date(year, month - 1, day).getDay()]})`;
};

/** 월요일부터 읽기 쉽게 적는다 (0=일) */
const formatWeekdays = (days: number[]) =>
  [...days]
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
    .map((day) => DAYS[day])
    .join(', ');

const isText = (value: string | false | null | undefined): value is string => Boolean(value);

const fromUser = (user: PendingUserDTO): Approval => {
  const shared = [user.share_phone && '연락처', user.show_birth_date && '생년월일'].filter(isText);
  return {
    key: `signup-${user.id}`,
    kind: 'signup',
    id: user.id,
    name: user.name,
    label: KIND_LABELS.signup,
    summary: `아이디 ${user.username}`,
    details: [
      user.phone,
      user.email,
      user.birth_date && `생년월일 ${user.birth_date}`,
      user.hire_date && `입사 예정 ${user.hire_date}`,
      user.unavailable_days?.length && `근무 불가 ${formatWeekdays(user.unavailable_days)}`,
      user.terms_agreed_at && `약관 동의 ${user.terms_agreed_at.slice(0, 10)}`,
      shared.length > 0 && `동료에게 ${shared.join('·')} 공개`,
    ].filter((detail): detail is string => typeof detail === 'string' && detail !== ''),
    note: null,
    status: 'PENDING',
    rejectReason: null,
    requestedAt: user.terms_agreed_at ?? null,
    days: [],
  };
};

const fromDayoff = (dayoff: DayOffResponse): Approval => ({
  key: `dayoff-${dayoff.id}`,
  kind: 'dayoff',
  id: dayoff.id,
  name: dayoff.user_name,
  label: KIND_LABELS.dayoff,
  summary: formatShortDay(dayoff.request_date),
  details: dayoff.is_weekend_or_holiday ? ['주말·공휴일'] : [],
  note: dayoff.reason,
  status: dayoff.status,
  rejectReason: dayoff.reject_reason,
  requestedAt: dayoff.created_at,
  days: [{ date: dayoff.request_date, name: dayoff.user_name }],
});

const fromShift = (shift: ShiftRequestResponse): Approval => {
  const describe = (
    name: string | null,
    date: string | null,
    start: string | null,
    end: string | null,
  ): string =>
    [
      name,
      date
        ? `${formatShortDay(date)} ${start?.slice(0, 5)}~${end?.slice(0, 5)}`
        : '(근무 정보 없음)',
    ]
      .filter(isText)
      .join(' ');
  const isExchange = shift.type === 'EXCHANGE';
  return {
    key: `shift-${shift.id}`,
    kind: 'shift',
    id: shift.id,
    name: shift.requester_name,
    label: isExchange ? '교대' : '대타',
    // 신청한 직원은 바로 앞에 이름이 나온다
    summary: `${describe(
      null,
      shift.requester_work_date,
      shift.requester_start_time,
      shift.requester_end_time,
    )} ${isExchange ? '↔' : '→'} ${
      isExchange || shift.target_work_date
        ? describe(
            shift.target_user_name,
            shift.target_work_date,
            shift.target_start_time,
            shift.target_end_time,
          )
        : shift.target_user_name
    }`,
    details: [],
    note: shift.note,
    status: shift.status,
    rejectReason: shift.reject_reason,
    requestedAt: shift.created_at,
    days: [
      { date: shift.requester_work_date, name: shift.requester_name },
      { date: shift.target_work_date, name: shift.target_user_name },
    ].filter((day): day is { date: string; name: string } => day.date !== null),
  };
};

const fromFixed = (fixed: FixedDayOffResponse): Approval => ({
  key: `fixed-${fixed.id}`,
  kind: 'fixed',
  id: fixed.id,
  name: fixed.user_name,
  label: KIND_LABELS.fixed,
  summary: `매주 ${formatWeekdays(fixed.requested_days)}`,
  details: [],
  note: fixed.reason,
  status: fixed.status,
  rejectReason: fixed.reject_reason,
  requestedAt: fixed.created_at,
  days: [],
});

interface Sources {
  users: PendingUserDTO[];
  dayoffs: DayOffResponse[];
  shifts: ShiftRequestResponse[];
  fixedDayoffs: FixedDayOffResponse[];
}

/** 모든 신청을 최근 신청 순으로 합친다 */
export const mergeApprovals = ({ users, dayoffs, shifts, fixedDayoffs }: Sources): Approval[] =>
  [
    ...users.map(fromUser),
    ...dayoffs.map(fromDayoff),
    ...shifts.map(fromShift),
    ...fixedDayoffs.map(fromFixed),
  ].sort((a, b) => (b.requestedAt ?? '').localeCompare(a.requestedAt ?? ''));
