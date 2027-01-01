import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import type { AttendanceIssueDTO, AttendanceSettingDTO } from './dto';

import { apiClient } from '@/shared/api/apiClients';
import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';

/** month: YYYY-MM */
export const useAttendanceIssuesQuery = (month: string) =>
  useQuery({
    queryKey: QUERY_KEYS.admin.attendanceIssues(month),
    queryFn: () => {
      const [year, number] = month.split('-').map(Number);
      return apiClient.get<AttendanceIssueDTO[]>({
        url: '/api/workstatus/admin/issues',
        params: { year, month: number },
      });
    },
    // 근태 관리에서 고치고 돌아오면 바로 반영되게 한다
    staleTime: 0,
  });

const SETTING_URL = '/api/workstatus/admin/issue-setting';

export const useAttendanceSettingQuery = () =>
  useQuery({
    queryKey: QUERY_KEYS.admin.attendanceIssueSetting(),
    queryFn: () => apiClient.get<AttendanceSettingDTO>({ url: SETTING_URL }),
  });

export const useSaveAttendanceSettingMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: AttendanceSettingDTO) =>
      apiClient.put<AttendanceSettingDTO>({ url: SETTING_URL, data }),
    onSuccess: () => {
      toast.success('지각 기준을 저장했습니다.');
      // 기준이 바뀌면 모든 달의 지각 목록이 달라진다
      return qc.invalidateQueries({ queryKey: QUERY_KEYS.admin.attendanceIssuesAll() });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
};
