import { useQuery } from '@tanstack/react-query';

import type { AuditLogDTO } from './dto';

import { apiClient } from '@/shared/api/apiClients';
import { QUERY_KEYS } from '@/shared/api/queryKeys';

/** month: YYYY-MM */
export const useAuditLogsQuery = (month: string) =>
  useQuery({
    queryKey: QUERY_KEYS.admin.auditLogs(month),
    queryFn: () => {
      const [year, number] = month.split('-').map(Number);
      return apiClient.get<AuditLogDTO[]>({
        url: '/api/admin/audit-logs',
        params: { year, month: number },
      });
    },
    staleTime: 0,
  });
