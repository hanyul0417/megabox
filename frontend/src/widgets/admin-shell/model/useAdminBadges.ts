import type { AdminBadgeKey } from './menu.config';

import { usePendingUsersQuery } from '@/features/admin/api/queries';
import { useBranchUnreadQuery } from '@/features/branch/api/queries';
import { useAdminDayOffsQuery, useAdminShiftRequestsQuery } from '@/features/schedule/api/queries';

/** 사이드바에 표시할 승인 대기 건수 */
export const useAdminBadges = (): Record<AdminBadgeKey, number> => {
  const { data: pendingUsers } = usePendingUsersQuery();
  const { data: dayoffs = [] } = useAdminDayOffsQuery();
  const { data: shifts = [] } = useAdminShiftRequestsQuery();

  const { data: branchUnread } = useBranchUnreadQuery();

  return {
    branchRequests: branchUnread?.requests ?? 0,
    branchChat: branchUnread?.chat ?? 0,
    signups: pendingUsers?.total ?? 0,
    requests:
      dayoffs.filter((d) => d.status === 'PENDING').length +
      shifts.filter((s) => s.status === 'PENDING').length,
  };
};
