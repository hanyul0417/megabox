export interface AttendanceRecordDTO {
  user_id: number;
  user_name: string | null;
  position: string | null;
  work_date: string;
  /** HH:MM:SS. 퇴근이 출근보다 이르면 다음 날 퇴근한 것 */
  check_in: string | null;
  break_start: string | null;
  break_end: string | null;
  check_out: string | null;
  total_work_hours: number;
  day_hours: number;
  night_hours: number;
  /** 휴식이 법정 시간보다 짧을 때의 안내 */
  break_warning: string | null;
  note: string | null;
}

export interface SaveAttendanceRequestDTO {
  check_in: string;
  break_start: string | null;
  break_end: string | null;
  check_out: string | null;
  note: string | null;
}

export interface AttendanceEmployeeDTO {
  id: number;
  name: string;
  position: string;
  hire_date?: string;
  is_active: boolean;
}

export interface RoundingHistoryDTO {
  id: number;
  applied_at: string;
  adjusted_count: number;
}

export interface UploadAttendanceResponseDTO {
  success_count: number;
  error_count: number;
  errors: string[];
}
