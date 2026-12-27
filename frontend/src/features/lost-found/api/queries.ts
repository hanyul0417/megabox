import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  cancelReturn,
  createFoundItem,
  deleteFoundItem,
  deleteLostReport,
  getFoundItems,
  getLostReports,
  getStaff,
  resolveLostReport,
  returnFoundItem,
  saveLostReport,
  updateFoundItem,
} from './service';

import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';

export const useStaffQuery = () =>
  useQuery({
    queryKey: QUERY_KEYS.lostFound.staff(),
    queryFn: getStaff,
    // 하루 종일 켜 두는 화면이라 새로 승인된 직원이 바로 보이게 한다
    staleTime: 0,
  });

export const useFoundItemsQuery = (done: boolean, q: string) =>
  useQuery({
    queryKey: QUERY_KEYS.lostFound.found(done, q),
    queryFn: () => getFoundItems(done, q),
    placeholderData: keepPreviousData,
  });

export const useLostReportsQuery = (done: boolean, q: string) =>
  useQuery({
    queryKey: QUERY_KEYS.lostFound.reports(done, q),
    queryFn: () => getLostReports(done, q),
    placeholderData: keepPreviousData,
  });

const useLostFoundMutation = <TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  message?: string,
) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => message && toast.success(message),
    onError: (error) => toast.error(getErrorMessage(error)),
    onSettled: () => qc.invalidateQueries({ queryKey: QUERY_KEYS.lostFound.base }),
  });
};

/** 접수번호를 화면에 크게 보여주므로 알림은 띄우지 않는다 */
export const useCreateFoundItemMutation = () => useLostFoundMutation(createFoundItem);
export const useUpdateFoundItemMutation = () =>
  useLostFoundMutation(updateFoundItem, '습득물을 수정했습니다.');
export const useDeleteFoundItemMutation = () =>
  useLostFoundMutation(deleteFoundItem, '습득물을 삭제했습니다.');
export const useReturnFoundItemMutation = () =>
  useLostFoundMutation(returnFoundItem, '찾아간 물건으로 처리했습니다.');
export const useCancelReturnMutation = () =>
  useLostFoundMutation(cancelReturn, '보관 중으로 되돌렸습니다.');

export const useSaveLostReportMutation = () =>
  useLostFoundMutation(saveLostReport, '분실 접수를 저장했습니다.');
export const useResolveLostReportMutation = () =>
  useLostFoundMutation(resolveLostReport, '처리 상태를 바꿨습니다.');
export const useDeleteLostReportMutation = () =>
  useLostFoundMutation(deleteLostReport, '분실 접수를 삭제했습니다.');
