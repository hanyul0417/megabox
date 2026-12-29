import { useQuery } from '@tanstack/react-query';

import type { AttendanceIssueDTO } from './dto';

import { apiClient } from '@/shared/api/apiClients';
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
