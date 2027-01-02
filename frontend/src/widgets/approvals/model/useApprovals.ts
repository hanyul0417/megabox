import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { mergeApprovals } from './approval';

import type { Approval } from './approval';

import {
  useApproveUserMutation,
  usePendingUsersQuery,
  useRejectUserMutation,
} from '@/features/admin/api/queries';
import {
  useAdminDayOffsQuery,
  useAdminFixedDayOffsQuery,
  useAdminShiftRequestsQuery,
  useApproveDayOffMutation,
  useApproveFixedDayOffMutation,
  useApproveShiftMutation,
  useDeleteApprovedDayOffMutation,
  useRejectDayOffMutation,
  useRejectFixedDayOffMutation,
  useRejectShiftMutation,
} from '@/features/schedule/api/queries';
import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';

/** 종류마다 다른 승인 API 를 한 모양으로 쓴다 */
export const useApprovals = () => {
  const queryClient = useQueryClient();
  const users = usePendingUsersQuery();
  const dayoffs = useAdminDayOffsQuery();
  const shifts = useAdminShiftRequestsQuery();
  const fixedDayoffs = useAdminFixedDayOffsQuery();
  const queries = [users, dayoffs, shifts, fixedDayoffs];
  const refetch = () => Promise.all(queries.map((query) => query.refetch()));

  const approveUser = useApproveUserMutation();
  const approveDayoff = useApproveDayOffMutation();
  const approveShift = useApproveShiftMutation();
  const approveFixed = useApproveFixedDayOffMutation();
  const rejectUser = useRejectUserMutation();
  const rejectDayoff = useRejectDayOffMutation();
  const rejectShift = useRejectShiftMutation();
  const rejectFixed = useRejectFixedDayOffMutation();
  const deleteDayoff = useDeleteApprovedDayOffMutation();

  // 다른 관리자가 먼저 처리했을 수 있으므로 실패하면 목록을 새로 받는다
  const onError = (error: unknown) => {
    toast.error(getErrorMessage(error));
    void refetch();
  };

  const approve = ({ kind, id }: Approval) => {
    if (kind === 'signup') approveUser.mutate(id, { onError });
    else if (kind === 'dayoff') approveDayoff.mutate(id, { onError });
    else if (kind === 'shift') approveShift.mutate(id, { onError });
    else {
      approveFixed.mutate(id, {
        onError,
        // 직원 관리에 보이는 고정 휴무도 바뀐다
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.usersBase() });
          void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.schedule.users() });
        },
      });
    }
  };

  const reject = ({ kind, id }: Approval, reason: string, onSuccess: () => void) => {
    const options = { onError, onSuccess };
    if (kind === 'signup') {
      rejectUser.mutate({ memberId: id, data: { reason: reason || undefined } }, options);
    } else if (kind === 'dayoff') rejectDayoff.mutate({ id, reason }, options);
    else if (kind === 'shift') rejectShift.mutate({ id, reason }, options);
    else rejectFixed.mutate({ id, reason }, options);
  };

  return {
    query: {
      isLoading: queries.some((query) => query.isLoading),
      isError: queries.some((query) => query.isError),
      refetch,
    },
    approvals: mergeApprovals({
      users: users.data?.items ?? [],
      dayoffs: dayoffs.data ?? [],
      shifts: shifts.data ?? [],
      fixedDayoffs: fixedDayoffs.data ?? [],
    }),
    approve,
    reject,
    remove: (id: number, onSettled: () => void) => deleteDayoff.mutate(id, { onSettled }),
    isPending: [
      approveUser,
      approveDayoff,
      approveShift,
      approveFixed,
      rejectUser,
      rejectDayoff,
      rejectShift,
      rejectFixed,
      deleteDayoff,
    ].some((mutation) => mutation.isPending),
  };
};
