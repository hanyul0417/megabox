import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  createAttendance,
  deleteAttendance,
  downloadAttendanceTemplate,
  exportAttendance,
  getAttendance,
  getEmployees,
  getRoundingHistory,
  revertRounding,
  roundTimes,
  updateAttendance,
  uploadAttendance,
} from './service';

import type { AttendanceRecordDTO, SaveAttendanceRequestDTO } from './dto';

import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';
import { downloadBlob } from '@/shared/lib/file';

const KEYS = QUERY_KEYS.admin;
const EMPLOYEE_PARAMS = { limit: 100 };

/** month: YYYY-MM. 비어 있으면 불러오지 않는다 */
export const useAttendanceQuery = (month: string) =>
  useQuery({
    queryKey: KEYS.attendance(month),
    queryFn: () => getAttendance(month),
    enabled: month !== '',
    // 출퇴근 화면에서 계속 기록되므로 열 때마다 새로 받는다
    staleTime: 0,
  });

/** 재직 중인 직원 */
export const useEmployeesQuery = () =>
  useQuery({
    queryKey: KEYS.users(EMPLOYEE_PARAMS),
    queryFn: () => getEmployees(EMPLOYEE_PARAMS),
    select: ({ items }) =>
      items.filter(({ is_active, position }) => is_active && position !== '시스템'),
  });

export const useRoundingHistoryQuery = (month: string) =>
  useQuery({
    queryKey: KEYS.attendanceRounding(month),
    queryFn: () => getRoundingHistory(month),
  });

const useAttendanceMutation = <TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  onSuccess: (data: TData) => void,
) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess,
    onError: (error) => toast.error(getErrorMessage(error)),
    // 근태가 바뀌면 급여, 근태 이상, 대시보드도 달라진다
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: KEYS.base }),
        qc.invalidateQueries({ queryKey: ['payroll'] }),
      ]),
  });
};

interface SaveVariables {
  userId: number;
  workDate: string;
  isNew: boolean;
  data: SaveAttendanceRequestDTO;
}

export const useSaveAttendanceMutation = () =>
  useAttendanceMutation(
    ({ userId, workDate, isNew, data }: SaveVariables) =>
      isNew
        ? createAttendance({ user_id: userId, work_date: workDate, ...data })
        : updateAttendance(userId, workDate, data),
    () => toast.success('근태 기록을 저장했습니다.'),
  );

interface BulkCreateVariables {
  userId: number;
  dates: string[];
  data: SaveAttendanceRequestDTO;
}

/** 한 건 저장할 때마다 그 달 급여를 다시 계산하므로 차례로 등록한다. 중간에 실패하면 멈춘다 */
const createRecords = async ({ userId, dates, data }: BulkCreateVariables) => {
  let created = 0;
  for (const workDate of dates) {
    try {
      await createAttendance({ user_id: userId, work_date: workDate, ...data });
      created += 1;
    } catch (error) {
      if (created === 0) throw error;
      break;
    }
  }
  return { created, failed: dates.length - created };
};

export const useBulkCreateAttendanceMutation = () =>
  useAttendanceMutation(createRecords, ({ created, failed }) =>
    failed === 0
      ? toast.success(`근태 기록 ${created}일을 등록했습니다.`)
      : toast.warning(`${created}일을 등록했고 ${failed}일은 등록하지 못했습니다.`),
  );

/** 한 건 지울 때마다 그 직원의 급여를 다시 계산하므로 차례로 지운다. 중간에 실패하면 멈춘다 */
const deleteRecords = async (records: AttendanceRecordDTO[]) => {
  let deleted = 0;
  for (const record of records) {
    try {
      await deleteAttendance(record);
      deleted += 1;
    } catch (error) {
      if (deleted === 0) throw error;
      break;
    }
  }
  return { deleted, failed: records.length - deleted };
};

export const useDeleteAttendanceMutation = () =>
  useAttendanceMutation(deleteRecords, ({ deleted, failed }) =>
    failed === 0
      ? toast.success(`근태 기록 ${deleted}건을 삭제했습니다.`)
      : toast.warning(`${deleted}건을 삭제했고 ${failed}건은 삭제하지 못했습니다.`),
  );

export const useRoundTimesMutation = () =>
  useAttendanceMutation(roundTimes, ({ adjusted_count }) =>
    toast.success(`출퇴근 시각 ${adjusted_count}건을 보정했습니다.`),
  );

export const useRevertRoundingMutation = () =>
  useAttendanceMutation(revertRounding, ({ restored_count }) =>
    toast.success(`출퇴근 시각 ${restored_count}건을 보정 전으로 되돌렸습니다.`),
  );

export const useUploadAttendanceMutation = () =>
  useAttendanceMutation(uploadAttendance, ({ success_count, error_count }) =>
    error_count === 0
      ? toast.success(`근태 기록 ${success_count}건을 등록했습니다.`)
      : toast.warning(`${success_count}건을 등록했고 ${error_count}건은 등록하지 못했습니다.`),
  );

export const useDownloadAttendanceTemplateMutation = () =>
  useMutation({
    mutationFn: downloadAttendanceTemplate,
    onSuccess: (blob) => downloadBlob(blob, '근태_양식.xlsx'),
    onError: () => toast.error('양식을 내려받지 못했습니다.'),
  });

export const useExportAttendanceMutation = () =>
  useMutation({
    mutationFn: exportAttendance,
    onSuccess: (blob, month) => downloadBlob(blob, `근태_${month.replace('-', '_')}.xlsx`),
    onError: () => toast.error('엑셀을 내려받지 못했습니다.'),
  });
