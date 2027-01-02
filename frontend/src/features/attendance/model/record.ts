import { addHours, eachDayOfInterval, endOfMonth, format, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';

import type {
  AttendanceEmployeeDTO,
  AttendanceRecordDTO,
  SaveAttendanceRequestDTO,
} from '../api/dto';

const POSITION_ORDER = ['관리자', '리더', '크루', '미화'];
/** 야간 근무가 끝나는 다음 날 오전 6시까지는 퇴근 누락으로 보지 않는다 (근태 이상과 같은 기준) */
const NIGHT_END_HOURS = 30;

export const getRecordKey = ({
  user_id,
  work_date,
}: Pick<AttendanceRecordDTO, 'user_id' | 'work_date'>) => `${user_id}-${work_date}`;

/** YYYY-MM → 그 달의 모든 날짜 */
export const getMonthDates = (month: string) => {
  const start = parseISO(`${month}-01`);
  return eachDayOfInterval({ start, end: endOfMonth(start) }).map((date) =>
    format(date, 'yyyy-MM-dd'),
  );
};

// ── 표시 ───────────────────────────────────────────────────────────────────
export const formatDay = (date: string) => format(parseISO(date), 'M.d (E)', { locale: ko });

export const formatTime = (time: string | null) => time?.slice(0, 5) ?? '-';

/** 급여와 같은 소수 둘째 자리까지 (예: 7.25시간) */
export const formatHours = (hours: number) => `${Number(hours.toFixed(2))}시간`;

export const isNextDayCheckOut = ({
  check_in,
  check_out,
}: Pick<AttendanceRecordDTO, 'check_in' | 'check_out'>) =>
  !!check_in && !!check_out && check_out < check_in;

export const isMissingCheckOut = ({ check_out, work_date }: AttendanceRecordDTO, now: Date) =>
  !check_out && now >= addHours(parseISO(work_date), NIGHT_END_HOURS);

/** 퇴근이나 출근이 빠졌거나 휴식이 모자란 기록 */
export const needsCheck = (record: AttendanceRecordDTO, now: Date) =>
  !record.check_in || !!record.break_warning || isMissingCheckOut(record, now);

export const sumHours = (records: AttendanceRecordDTO[]) => ({
  total: records.reduce((sum, { total_work_hours }) => sum + total_work_hours, 0),
  day: records.reduce((sum, { day_hours }) => sum + day_hours, 0),
  night: records.reduce((sum, { night_hours }) => sum + night_hours, 0),
});

// ── 묶음 ───────────────────────────────────────────────────────────────────
export interface AttendanceGroup {
  key: string;
  title: string;
  /** 직원별로 볼 때의 직급 */
  position: string | null;
  records: AttendanceRecordDTO[];
}

const groupRecords = (
  records: AttendanceRecordDTO[],
  getKey: (record: AttendanceRecordDTO) => string,
) => {
  const groups = new Map<string, AttendanceRecordDTO[]>();
  for (const record of records) {
    const key = getKey(record);
    groups.set(key, [...(groups.get(key) ?? []), record]);
  }
  return [...groups];
};

const getPositionOrder = (position: string | null) => {
  const order = POSITION_ORDER.indexOf(position ?? '');
  return order === -1 ? POSITION_ORDER.length : order;
};

/** 직급, 입사일 순서. 안의 기록은 날짜순. 관리자를 뺀 재직자는 기록이 없어도 나온다 */
export const groupByEmployee = (
  records: AttendanceRecordDTO[],
  employees: AttendanceEmployeeDTO[],
): AttendanceGroup[] => {
  const hireDates = new Map(employees.map(({ id, hire_date }) => [id, hire_date ?? '']));
  const groups: AttendanceGroup[] = groupRecords(records, ({ user_id }) => String(user_id)).map(
    ([key, items]) => ({
      key,
      title: items[0].user_name ?? '이름 없음',
      position: items[0].position,
      records: [...items].sort((a, b) => a.work_date.localeCompare(b.work_date)),
    }),
  );
  const recordedKeys = new Set(groups.map(({ key }) => key));
  const unrecorded = employees
    .filter(({ id, position }) => position !== '관리자' && !recordedKeys.has(String(id)))
    .map(({ id, name, position }) => ({ key: String(id), title: name, position, records: [] }));

  return [...groups, ...unrecorded].sort(
    (a, b) =>
      getPositionOrder(a.position) - getPositionOrder(b.position) ||
      (hireDates.get(Number(a.key)) ?? '').localeCompare(hireDates.get(Number(b.key)) ?? '') ||
      a.title.localeCompare(b.title, 'ko'),
  );
};

/** 최근 날짜부터. 안의 기록은 출근한 순서 */
export const groupByDay = (records: AttendanceRecordDTO[]): AttendanceGroup[] =>
  groupRecords(records, ({ work_date }) => work_date)
    .map(([key, items]) => ({
      key,
      title: formatDay(key),
      position: null,
      records: [...items].sort((a, b) => (a.check_in ?? '').localeCompare(b.check_in ?? '')),
    }))
    .sort((a, b) => b.key.localeCompare(a.key));

// ── 입력 ───────────────────────────────────────────────────────────────────
export interface AttendanceForm {
  /** HH:MM, 없으면 빈 문자열 */
  check_in: string;
  break_start: string;
  break_end: string;
  check_out: string;
  note: string;
}

export const toForm = (record?: AttendanceRecordDTO): AttendanceForm => ({
  check_in: record?.check_in?.slice(0, 5) ?? '',
  break_start: record?.break_start?.slice(0, 5) ?? '',
  break_end: record?.break_end?.slice(0, 5) ?? '',
  check_out: record?.check_out?.slice(0, 5) ?? '',
  note: record?.note ?? '',
});

/** 고치지 않은 시각은 초까지 그대로 보낸다. 비고만 고쳤는데 근무시간이 달라지지 않게 한다 */
export const toRequest = (
  form: AttendanceForm,
  record?: AttendanceRecordDTO,
): SaveAttendanceRequestDTO => {
  const keep = (value: string, original?: string | null) =>
    original?.slice(0, 5) === value ? original : value;
  return {
    check_in: keep(form.check_in, record?.check_in),
    break_start: keep(form.break_start, record?.break_start) || null,
    break_end: keep(form.break_end, record?.break_end) || null,
    check_out: keep(form.check_out, record?.check_out) || null,
    note: form.note.trim() || null,
  };
};

/** 저장할 수 없는 이유. 문제가 없으면 null */
export const getFormError = (form: AttendanceForm): string | null => {
  if (!form.check_in) return '출근 시각을 입력해 주세요.';
  if (form.break_end && !form.break_start) return '휴식 시작 시각을 입력해 주세요.';
  if (form.check_out && form.break_start && !form.break_end)
    return '휴식 종료 시각을 입력해 주세요.';
  return null;
};

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** 시작부터 종료까지(분). 종료가 더 이르면 다음 날로 본다 */
const getMinutesBetween = (start: string, end: string) =>
  start && end ? (toMinutes(end) - toMinutes(start) + 1440) % 1440 : 0;

/** 입력한 시각으로 계산한 근무와 휴식(분). 퇴근이 없으면 null */
export const getWorkMinutes = (form: AttendanceForm) => {
  if (!form.check_in || !form.check_out) return null;
  const rest = getMinutesBetween(form.break_start, form.break_end);
  return { work: Math.max(getMinutesBetween(form.check_in, form.check_out) - rest, 0), rest };
};

export const formatMinutes = (minutes: number) =>
  [minutes >= 60 && `${Math.floor(minutes / 60)}시간`, minutes % 60 > 0 && `${minutes % 60}분`]
    .filter(Boolean)
    .join(' ') || '0분';
