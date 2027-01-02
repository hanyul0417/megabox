import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  deleteDistributor,
  downloadDistributorTemplate,
  getDistributors,
  saveDistributor,
  uploadDistributors,
} from './service';

import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';
import { downloadBlob } from '@/shared/lib/file';

export const useDistributorsQuery = () =>
  useQuery({ queryKey: QUERY_KEYS.accounting.distributors(), queryFn: getDistributors });

const useDistributorMutation = <TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  getMessage: (data: TData) => string,
) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (data) => toast.success(getMessage(data)),
    onError: (error) => toast.error(getErrorMessage(error)),
    // 실패해도 갱신한다 — 다른 관리자가 먼저 바꾼 내용이 바로 보인다
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: QUERY_KEYS.accounting.distributors() }),
        // 영화목록에 배급사 정보와 정산 방식이 나온다
        qc.invalidateQueries({ queryKey: QUERY_KEYS.film.base }),
      ]),
  });
};

export const useSaveDistributorMutation = () =>
  useDistributorMutation(saveDistributor, () => '배급사를 저장했습니다.');

export const useDeleteDistributorMutation = () =>
  useDistributorMutation(deleteDistributor, () => '배급사를 삭제했습니다.');

export const useUploadDistributorsMutation = () =>
  useDistributorMutation(
    uploadDistributors,
    ({ created, updated }) => `배급사 ${created}곳을 추가하고 ${updated}곳을 수정했습니다.`,
  );

export const useDownloadDistributorTemplateMutation = () =>
  useMutation({
    mutationFn: downloadDistributorTemplate,
    onSuccess: (blob) => downloadBlob(blob, '배급사 등록 양식.xlsx'),
    onError: () => toast.error('양식을 내려받지 못했습니다.'),
  });
