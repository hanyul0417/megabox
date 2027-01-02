import type {
  AttendanceEmployeeDTO,
  AttendanceRecordDTO,
  RoundingHistoryDTO,
  SaveAttendanceRequestDTO,
  UploadAttendanceResponseDTO,
} from './dto';

import { apiClient } from '@/shared/api/apiClients';

const BASE = '/api/workstatus/admin';
/** 한 달 급여를 모두 다시 계산하거나 엑셀을 처리하면 기본 5초로는 끊길 수 있음 */
const LONG_TIMEOUT = 120_000;

/** YYYY-MM → { year, month } */
const toParams = (month: string) => {
  const [year, number] = month.split('-').map(Number);
  return { year, month: number };
};

export const getAttendance = (month: string) =>
  apiClient
    .get<{ records: AttendanceRecordDTO[] }>({ url: `${BASE}/monthly`, params: toParams(month) })
    .then(({ records }) => records);

export const getEmployees = (params: { limit: number }) =>
  apiClient.get<{ items: AttendanceEmployeeDTO[] }>({ url: '/api/admin/users', params });

/** 같은 날 기록이 있으면 덮어쓴다 */
export const createAttendance = (
  data: SaveAttendanceRequestDTO & { user_id: number; work_date: string },
) => apiClient.post<AttendanceRecordDTO>({ url: `${BASE}/record`, data });

export const updateAttendance = (
  userId: number,
  workDate: string,
  data: SaveAttendanceRequestDTO,
) => apiClient.patch<AttendanceRecordDTO>({ url: `${BASE}/record/${userId}/${workDate}`, data });

export const deleteAttendance = ({
  user_id,
  work_date,
}: Pick<AttendanceRecordDTO, 'user_id' | 'work_date'>) =>
  apiClient.delete<void>({ url: `${BASE}/record/${user_id}/${work_date}` });

// 시간 보정
export const getRoundingHistory = (month: string) =>
  apiClient.get<RoundingHistoryDTO | null>({
    url: `${BASE}/round-times/latest`,
    params: toParams(month),
  });

export const roundTimes = ({ month, password }: { month: string; password: string }) =>
  apiClient.post<{ adjusted_count: number }>({
    url: `${BASE}/round-times`,
    data: { ...toParams(month), password },
    timeout: LONG_TIMEOUT,
  });

export const revertRounding = (historyId: number) =>
  apiClient.post<{ restored_count: number }>({
    url: `${BASE}/round-times/${historyId}/revert`,
    data: {},
    timeout: LONG_TIMEOUT,
  });

// 엑셀
export const downloadAttendanceTemplate = () =>
  apiClient.get<Blob>({ url: `${BASE}/template`, responseType: 'blob', timeout: LONG_TIMEOUT });

export const exportAttendance = (month: string) =>
  apiClient.get<Blob>({
    url: `${BASE}/export`,
    params: toParams(month),
    responseType: 'blob',
    timeout: LONG_TIMEOUT,
  });

export const uploadAttendance = (file: File) =>
  apiClient.post<UploadAttendanceResponseDTO>({
    url: `${BASE}/bulk-import`,
    data: { file },
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: LONG_TIMEOUT,
  });
