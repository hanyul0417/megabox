/** late=지각, absent=미출근, no_check_out=퇴근 누락 */
export type AttendanceIssueKind = 'late' | 'absent' | 'no_check_out';

export interface AttendanceSettingDTO {
  /** 몇 분 늦은 것부터 지각으로 보는지. 1이면 1분만 늦어도 지각 */
  late_from_minutes: number;
}

export interface AttendanceIssueDTO {
  user_id: number;
  user_name: string;
  position: string;
  /** YYYY-MM-DD */
  work_date: string;
  kind: AttendanceIssueKind;
  /** 지각일 때만 */
  late_minutes: number | null;
  /** HH:MM. 스케줄 없이 출근했으면 null */
  scheduled_start: string | null;
  scheduled_end: string | null;
  /** HH:MM. 시간 보정 전에 실제로 찍은 시각 */
  check_in: string | null;
  check_out: string | null;
}
