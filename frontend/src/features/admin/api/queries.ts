import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  approveUser,
  autoCalculatePayDate,
  bulkUpdateWage,
  createAdminUser,
  createHoliday,
  createInsuranceRate,
  createShiftPreset,
  deleteAdminUser,
  getDeletedUsers,
  restoreUser,
  deleteHoliday,
  deleteInsuranceRate,
  deleteShiftPreset,
  createPayDate,
  deletePayDate,
  getAdminUsers,
  getCurrentDefaultWage,
  getDayoffSetting,
  getDefaultWages,
  getPayDates,
  getHolidays,
  getInsuranceRates,
  getPendingUsers,
  getShiftPresets,
  getUniforms,
  issueUniform,
  removeUniform,
  returnUniform,
  cancelUniformReturn,
  getUniformStock,
  updateUniformStock,
  getUserPayrollHistory,
  rejectUser,
  suspendUser,
  syncDefaultWage,
  updateDayoffSetting,
  updatePayDate,
  syncHolidays,
  unsuspendUser,
  updateAdminUser,
  updateHoliday,
  updateInsuranceRate,
  updateShiftPreset,
  purgeUser,
  sendAdminBroadcast,
  getBroadcastContacts,
  uploadAdminUserAvatar,
  deleteAdminUserAvatar,
} from './service';

import type {
  BulkUpdateWageRequestDTO,
  CreateAdminUserRequestDTO,
  CreateHolidayRequestDTO,
  CreateShiftPresetRequestDTO,
  InsuranceRateCreateDTO,
  PayDateCreateDTO,
  PayDateUpdateDTO,
  RejectUserRequestDTO,
  SuspendUserRequestDTO,
  UpdateAdminUserRequestDTO,
  UpdateDayoffSettingRequestDTO,
  DeleteAdminUserRequestDTO,
  UpdateHolidayRequestDTO,
  UpdateShiftPresetRequestDTO,
  UniformWithUserDTO,
  AdminBroadcastRequestDTO,
} from './dto';

import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';

const ADMIN_QUERY_KEYS = QUERY_KEYS.admin;

// 공휴일
export function useHolidaysQuery(year: number) {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.holidays(year),
    queryFn: () => getHolidays(year),
  });
}

export function useCreateHolidayMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateHolidayRequestDTO) => createHoliday(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.holidaysBase() });
    },
  });
}

export function useUpdateHolidayMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateHolidayRequestDTO }) =>
      updateHoliday(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.holidaysBase() });
    },
  });
}

export function useDeleteHolidayMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteHoliday(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.holidaysBase() });
    },
  });
}

export function useSyncHolidaysMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (year: number) => syncHolidays(year),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.holidaysBase() });
    },
  });
}

// 직원 관리
/** 삭제되지 않은 전 직원 (가입 대기·거절 포함) */
export function useAdminUsersQuery() {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.usersBase(),
    queryFn: getAdminUsers,
  });
}

export function useCreateAdminUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateAdminUserRequestDTO) => createAdminUser(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.usersBase() });
    },
  });
}

export function useUpdateAdminUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, data }: { memberId: number; data: UpdateAdminUserRequestDTO }) =>
      updateAdminUser(memberId, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.usersBase() });
      // 근무표에서 고정 휴무를 확인한다
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.schedule.users() });
    },
  });
}

export function useDeleteAdminUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, data }: { memberId: number; data: DeleteAdminUserRequestDTO }) =>
      deleteAdminUser(memberId, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.usersBase() });
    },
  });
}

export function useDeletedUsersQuery(params?: { limit?: number; offset?: number }) {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.deletedUsers(),
    queryFn: () => getDeletedUsers(params),
  });
}

export function useRestoreUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId: number) => restoreUser(memberId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.usersBase() });
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.deletedUsers() });
      toast.success('직원이 복구되었습니다.');
    },
  });
}

export function usePurgeUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, admin_password }: { memberId: number; admin_password: string }) =>
      purgeUser(memberId, { admin_password }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.deletedUsers() });
    },
  });
}

// 가입 승인 관리
export function usePendingUsersQuery(params?: { limit?: number; offset?: number }) {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.pendingUsers(),
    queryFn: () => getPendingUsers(params),
  });
}

export function useApproveUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId: number) => approveUser(memberId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.pendingUsers() });
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.usersBase() });
      toast.success('가입이 승인되었습니다.');
    },
  });
}

export function useRejectUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, data }: { memberId: number; data?: RejectUserRequestDTO }) =>
      rejectUser(memberId, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.pendingUsers() });
      toast.success('가입이 거절되었습니다.');
    },
  });
}

export function useSuspendUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, data }: { memberId: number; data?: SuspendUserRequestDTO }) =>
      suspendUser(memberId, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.usersBase() });
      toast.success('계정이 정지되었습니다.');
    },
  });
}

export function useUnsuspendUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId: number) => unsuspendUser(memberId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.usersBase() });
      toast.success('계정 정지가 해제되었습니다.');
    },
  });
}

// 4대보험 요율
export function useInsuranceRatesQuery() {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.insuranceRates(),
    queryFn: getInsuranceRates,
  });
}

export function useCreateInsuranceRateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: InsuranceRateCreateDTO) => createInsuranceRate(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.insuranceRates() });
    },
  });
}

export function useUpdateInsuranceRateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ year, data }: { year: number; data: InsuranceRateCreateDTO }) =>
      updateInsuranceRate(year, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.insuranceRates() });
    },
  });
}

// 최저임금
export function useBulkUpdateWageMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: BulkUpdateWageRequestDTO) => bulkUpdateWage(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.usersBase() });
    },
  });
}

export function useCurrentDefaultWageQuery() {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.currentDefaultWage(),
    queryFn: getCurrentDefaultWage,
    retry: false,
  });
}

export function useDefaultWagesQuery() {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.defaultWages(),
    queryFn: getDefaultWages,
  });
}

export function useSyncDefaultWageMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (year: number) => syncDefaultWage(year),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.defaultWages() });
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.currentDefaultWage() });
    },
  });
}

// 급여 지급일
export function usePayDatesQuery(year: number) {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.payDates(year),
    queryFn: () => getPayDates(year),
  });
}

interface AutoPayDatesVariables {
  year: number;
  months: number[];
  paymentDay?: number;
}

const calculatePayDates = async ({ year, months, paymentDay }: AutoPayDatesVariables) => {
  for (const month of months) {
    await autoCalculatePayDate({ year, month, payment_day: paymentDay });
  }
};

export function useAutoPayDatesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: calculatePayDates,
    // 중간에 실패해도 그 앞까지는 저장된다
    onSettled: (_data, _error, { year }) =>
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.payDates(year) }),
  });
}

interface FillVariables {
  year: number;
  holidays: boolean;
  wage: boolean;
  /** 지급일이 없는 달 */
  months: number[];
}

/** 없는 항목만 채우고, 채우지 못한 항목의 이름을 돌려준다 */
const fillPayStandards = async ({ year, holidays, wage, months }: FillVariables) => {
  const failed: string[] = [];
  const run = async (label: string, task: () => Promise<unknown>) => {
    try {
      await task();
    } catch {
      failed.push(label);
    }
  };

  if (holidays) {
    await run('공휴일', async () => {
      const { saved } = await syncHolidays(year);
      if (saved === 0) throw new Error('아직 발표되지 않은 해');
    });
  }
  if (wage) await run('최저시급', () => syncDefaultWage(year));
  // 공휴일을 피해 정하므로 공휴일이 없으면 계산하지 않는다
  if (months.length > 0) {
    if (failed.includes('공휴일')) failed.push('급여 지급일');
    else await run('급여 지급일', () => calculatePayDates({ year, months }));
  }
  return failed;
};

export function useFillPayStandardsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fillPayStandards,
    onSettled: (_data, _error, { year }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.holidaysBase() }),
        queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.defaultWages() }),
        queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.currentDefaultWage() }),
        queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.payDates(year) }),
      ]),
  });
}

export function useCreatePayDateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: PayDateCreateDTO) => createPayDate(data),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.payDates(vars.year) });
    },
  });
}

export function useUpdatePayDateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ year, month, data }: { year: number; month: number; data: PayDateUpdateDTO }) =>
      updatePayDate(year, month, data),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.payDates(vars.year) });
    },
  });
}

export function useDeletePayDateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ year, month }: { year: number; month: number }) => deletePayDate(year, month),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.payDates(vars.year) });
    },
  });
}

export function useUserPayrollHistoryQuery(userId: number, enabled: boolean) {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.userPayrollHistory(userId),
    queryFn: () => getUserPayrollHistory(userId),
    enabled: enabled && userId > 0,
  });
}

// 유니폼
export function useUniformsQuery() {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.uniforms(),
    queryFn: getUniforms,
  });
}

export function useUniformStockQuery() {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.uniformStock(),
    queryFn: getUniformStock,
  });
}

/** 지급·수정·반납. 남은 재고도 함께 바뀐다 */
function useUniformMutation<T>(
  mutationFn: (variables: T) => Promise<UniformWithUserDTO>,
  message: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => toast.success(message),
    onError: (error) => toast.error(getErrorMessage(error)),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.uniforms() }),
        queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.uniformStock() }),
      ]),
  });
}

export const useIssueUniformMutation = () => useUniformMutation(issueUniform, '저장했습니다.');

export const useRemoveUniformMutation = () =>
  useUniformMutation(removeUniform, '지급 기록을 지웠습니다.');

export const useReturnUniformMutation = () =>
  useUniformMutation(returnUniform, '반납으로 기록했습니다.');

export const useCancelUniformReturnMutation = () =>
  useUniformMutation(cancelUniformReturn, '반납을 취소했습니다.');

export function useUpdateUniformStockMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateUniformStock,
    onSuccess: (stock) => {
      queryClient.setQueryData(ADMIN_QUERY_KEYS.uniformStock(), stock);
      toast.success('재고를 저장했습니다.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useDeleteInsuranceRateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (year: number) => deleteInsuranceRate(year),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.insuranceRates() });
    },
  });
}

// 시프트 프리셋
export function useShiftPresetsQuery() {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.shiftPresets(),
    queryFn: getShiftPresets,
  });
}

export function useCreateShiftPresetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateShiftPresetRequestDTO) => createShiftPreset(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.shiftPresets() });
      toast.success('시프트 프리셋이 추가되었습니다.');
    },
  });
}

export function useUpdateShiftPresetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdateShiftPresetRequestDTO }) =>
      updateShiftPreset(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.shiftPresets() });
      toast.success('시프트 프리셋이 수정되었습니다.');
    },
  });
}

export function useDeleteShiftPresetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteShiftPreset(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.shiftPresets() });
      toast.success('시프트 프리셋이 삭제되었습니다.');
    },
  });
}

// 휴무 한도 설정
export function useDayoffSettingQuery() {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.dayoffSetting(),
    queryFn: getDayoffSetting,
  });
}

export function useUpdateDayoffSettingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateDayoffSettingRequestDTO) => updateDayoffSetting(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.dayoffSetting() });
      toast.success('저장했습니다.');
    },
  });
}

// ── 관리자 알림 발송 ──────────────────────────────────────────────────────
export function useBroadcastContactsQuery() {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.broadcastContacts(),
    queryFn: getBroadcastContacts,
  });
}

export function useSendBroadcastMutation() {
  return useMutation({
    mutationFn: (data: AdminBroadcastRequestDTO) => sendAdminBroadcast(data),
    onSuccess: (res) => {
      toast.success(
        res.recipient_count > 1 ? `${res.recipient_count}명에게 발송했습니다.` : '발송했습니다.',
      );
    },
  });
}

// ─── 관리자: 직원 프로필 이미지 ───────────────────────────────────────────────

// interceptors.ts가 서버 에러를 ApiError(message)로 변환하므로 message를 우선 사용
const getErrorDetail = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
};

export function useUploadAdminUserAvatarMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, file }: { memberId: number; file: File }) =>
      uploadAdminUserAvatar(memberId, file),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.usersBase() });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.mypage.profile() });
      toast.success('프로필 사진이 변경되었습니다.');
    },
    onError: (error) => {
      toast.error(getErrorDetail(error, '프로필 사진 변경에 실패했습니다.'));
    },
  });
}

export function useDeleteAdminUserAvatarMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId: number) => deleteAdminUserAvatar(memberId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.usersBase() });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.mypage.profile() });
      toast.success('기본 프로필로 변경되었습니다.');
    },
    onError: (error) => {
      toast.error(getErrorDetail(error, '프로필 사진 삭제에 실패했습니다.'));
    },
  });
}
