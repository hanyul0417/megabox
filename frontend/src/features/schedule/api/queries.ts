import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { toast } from 'sonner';

import {
  approveDayOff,
  approveFixedDayOff,
  approveShiftRequest,
  createDayOff,
  createFixedDayOff,
  createSchedule,
  createScheduleWeek,
  createShiftRequest,
  deleteApprovedDayOff,
  deleteSchedule,
  getAdminDayOffs,
  getAdminFixedDayOffs,
  getAdminShiftRequests,
  getAllShiftRequests,
  getDayOffCalendar,
  getMyDayOffs,
  getMyFixedDayOffs,
  getMyShiftRequests,
  getScheduleUsers,
  getWeekMembers,
  getWeekSchedule,
  rejectDayOff,
  rejectFixedDayOff,
  rejectShiftRequest,
  setWeekMembers,
  updateSchedule,
  updateWeekStatus,
} from './service';

import type {
  DayOffCreateDTO,
  FixedDayOffCreateDTO,
  ScheduleCreateDTO,
  ScheduleUpdateDTO,
  ScheduleWeekCreateDTO,
  ScheduleWeekStatusUpdateDTO,
  ShiftRequestCreateDTO,
} from './dto';

import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';

const SK = QUERY_KEYS.schedule;

// ─── 주간 스케줄 ──────────────────────────────────────────

export function useWeekScheduleQuery(year: number, week: number) {
  return useQuery({
    queryKey: SK.week(year, week),
    queryFn: () => getWeekSchedule(year, week),
    staleTime: 1000 * 60 * 2,
  });
}

/** 그 주에 지정한 직원 명단 (관리자 전용) */
export function useWeekMembersQuery(year: number, week: number, enabled: boolean) {
  return useQuery({
    queryKey: SK.members(year, week),
    queryFn: () => getWeekMembers(year, week),
    staleTime: 1000 * 60 * 2,
    enabled,
  });
}

export function useSetWeekMembersMutation(year: number, week: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userIds: number[]) => setWeekMembers(year, week, userIds),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SK.base });
      toast.success('근무 명단을 저장했습니다.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useCreateScheduleWeekMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: ScheduleWeekCreateDTO) => createScheduleWeek(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SK.base });
      toast.success('주차 스케줄이 생성되었습니다.');
    },
  });
}

export function useUpdateWeekStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      year,
      week,
      data,
    }: {
      year: number;
      week: number;
      data: ScheduleWeekStatusUpdateDTO;
    }) => updateWeekStatus(year, week, data),
    onSuccess: (_, { data }) => {
      void queryClient.invalidateQueries({ queryKey: SK.base });
      toast.success(
        data.status === 'CONFIRMED'
          ? '스케줄이 확정되었습니다. 직원들이 확인할 수 있습니다.'
          : '스케줄이 초안으로 변경되었습니다.',
      );
    },
    onError: (err: unknown) => {
      const message = err instanceof Error ? err.message : '스케줄 상태 변경에 실패했습니다.';
      toast.error(message);
      // 응답만 못 받고 서버에는 반영됐을 수 있으므로 최신 상태를 다시 조회한다
      void queryClient.invalidateQueries({ queryKey: SK.base });
    },
  });
}

// ─── 스케줄 CRUD ──────────────────────────────────────────

export function useCreateScheduleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ scheduleWeekId, data }: { scheduleWeekId: number; data: ScheduleCreateDTO }) =>
      createSchedule(scheduleWeekId, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SK.base });
      toast.success('스케줄이 생성되었습니다.');
    },
    onError: (err: unknown) => {
      const message = err instanceof Error ? err.message : '스케줄 생성에 실패했습니다.';
      toast.error(message);
    },
  });
}

export function useUpdateScheduleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: ScheduleUpdateDTO }) => updateSchedule(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SK.base });
      toast.success('스케줄이 수정되었습니다.');
    },
    onError: (err: unknown) => {
      if (isAxiosError(err) && err.response?.status === 409) {
        const detail = err.response.data?.detail;
        if (typeof detail === 'object' && detail !== null && 'message' in detail) {
          toast.error(detail.message as string);
        } else if (typeof detail === 'string') {
          toast.error(detail);
        } else {
          toast.error('해당 날짜에 스케줄을 등록할 수 없습니다.');
        }
      } else {
        toast.error('스케줄 수정에 실패했습니다.');
      }
    },
  });
}

export function useDeleteScheduleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteSchedule(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SK.base });
      toast.success('스케줄이 삭제되었습니다.');
    },
    onError: () => {
      toast.error('스케줄 삭제에 실패했습니다.');
    },
  });
}

// ─── 직원 목록 ────────────────────────────────────────────

export function useScheduleUsersQuery() {
  return useQuery({
    queryKey: SK.users(),
    queryFn: getScheduleUsers,
    staleTime: 1000 * 60 * 5,
  });
}

// ─── 휴무 신청 ────────────────────────────────────────────

export function useMyDayOffsQuery() {
  return useQuery({
    queryKey: SK.myDayoffs(),
    queryFn: getMyDayOffs,
  });
}

export function useAdminDayOffsQuery() {
  return useQuery({
    queryKey: SK.adminDayoffs(),
    queryFn: getAdminDayOffs,
  });
}

export function useDayOffCalendarQuery(year: number, month: number) {
  return useQuery({
    queryKey: SK.calendarDayoffs(year, month),
    queryFn: () => getDayOffCalendar(year, month),
    staleTime: 1000 * 60 * 2,
  });
}

export function useCreateDayOffMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: DayOffCreateDTO) => createDayOff(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SK.dayoffsBase() });
      toast.success('휴무 신청이 완료되었습니다.');
    },
  });
}

export function useApproveDayOffMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => approveDayOff(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SK.dayoffsBase() });
      toast.success('휴무 신청을 승인했습니다.');
    },
  });
}

export function useRejectDayOffMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) => rejectDayOff(id, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SK.dayoffsBase() });
      toast.success('휴무 신청을 반려했습니다.');
    },
  });
}

export function useDeleteApprovedDayOffMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteApprovedDayOff(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SK.dayoffsBase() });
      toast.success('승인된 휴무를 삭제했습니다.');
    },
    onError: () => {
      toast.error('휴무 삭제에 실패했습니다.');
    },
  });
}

// ─── 근무교대 ─────────────────────────────────────────────

export function useMyShiftRequestsQuery() {
  return useQuery({
    queryKey: SK.myShifts(),
    queryFn: getMyShiftRequests,
  });
}

export function useAllShiftRequestsQuery() {
  return useQuery({
    queryKey: SK.allShifts(),
    queryFn: getAllShiftRequests,
  });
}

export function useAdminShiftRequestsQuery() {
  return useQuery({
    queryKey: SK.adminShifts(),
    queryFn: getAdminShiftRequests,
  });
}

export function useCreateShiftRequestMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: ShiftRequestCreateDTO) => createShiftRequest(data),
    onSuccess: (_, data) => {
      void queryClient.invalidateQueries({ queryKey: SK.shiftsBase() });
      toast.success(
        data.type === 'EXCHANGE'
          ? '근무교대 신청이 완료되었습니다.'
          : '대타 신청이 완료되었습니다.',
      );
    },
    onError: (err: unknown) => {
      if (
        typeof err === 'object' &&
        err !== null &&
        'response' in err
      ) {
        const axErr = err as { response?: { data?: { detail?: { message?: string } | string } } };
        const detail = axErr.response?.data?.detail;
        if (typeof detail === 'object' && detail !== null && 'message' in detail) {
          toast.error(detail.message as string);
          return;
        }
        if (typeof detail === 'string') {
          toast.error(detail);
          return;
        }
      }
      toast.error('근무교대 신청에 실패했습니다.');
    },
  });
}

// ─── 고정휴무 신청 ────────────────────────────────────────

export function useMyFixedDayOffsQuery() {
  return useQuery({
    queryKey: SK.myFixedDayoffs(),
    queryFn: getMyFixedDayOffs,
  });
}

export function useAdminFixedDayOffsQuery() {
  return useQuery({
    queryKey: SK.adminFixedDayoffs(),
    queryFn: getAdminFixedDayOffs,
  });
}

export function useCreateFixedDayOffMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: FixedDayOffCreateDTO) => createFixedDayOff(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SK.fixedDayoffsBase() });
      toast.success('고정휴무 신청이 완료되었습니다.');
    },
    onError: (err: unknown) => {
      if (isAxiosError(err)) {
        const detail = err.response?.data?.detail;
        if (typeof detail === 'string') {
          toast.error(detail);
          return;
        }
      }
      toast.error('고정휴무 신청에 실패했습니다.');
    },
  });
}

export function useApproveFixedDayOffMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => approveFixedDayOff(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SK.fixedDayoffsBase() });
      toast.success('고정휴무 신청을 승인했습니다.');
    },
  });
}

export function useRejectFixedDayOffMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      rejectFixedDayOff(id, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SK.fixedDayoffsBase() });
      toast.success('고정휴무 신청을 반려했습니다.');
    },
  });
}

export function useApproveShiftMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => approveShiftRequest(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SK.base });
      toast.success('근무교대 신청이 승인되었습니다. 스케줄이 자동으로 변경됩니다.');
    },
  });
}

export function useRejectShiftMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) => rejectShiftRequest(id, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SK.shiftsBase() });
      toast.success('근무교대 신청을 반려했습니다.');
    },
  });
}
