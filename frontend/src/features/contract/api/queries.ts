import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  cancelContract,
  createContract,
  createResignation,
  deleteContract,
  getContractPdf,
  getContracts,
  getMyContractPdf,
  getMyContracts,
  getOptions,
  getSeal,
  getSignatures,
  getSignPage,
  openContract,
  reissueLink,
  saveSeal,
  signContract,
} from './service';

import type { SignRequestDTO } from './dto';

import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';
import { downloadBlob } from '@/shared/lib/file';

const showError = (error: unknown) => toast.error(getErrorMessage(error));

export const useContractsQuery = () =>
  useQuery({ queryKey: QUERY_KEYS.contract.list(), queryFn: getContracts });
export const useContractOptionsQuery = () =>
  useQuery({ queryKey: QUERY_KEYS.contract.options(), queryFn: getOptions });
export const useSealQuery = () =>
  useQuery({ queryKey: QUERY_KEYS.contract.seal(), queryFn: getSeal });
export const useContractSignaturesQuery = (id: number) =>
  useQuery({ queryKey: QUERY_KEYS.contract.signatures(id), queryFn: () => getSignatures(id) });
export const useMyContractsQuery = (enabled: boolean) =>
  useQuery({ queryKey: QUERY_KEYS.contract.mine(), queryFn: getMyContracts, enabled });

const useContractMutation = <T, R>(mutationFn: (variables: T) => Promise<R>, message?: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => message && toast.success(message),
    onError: showError,
    onSettled: () => qc.invalidateQueries({ queryKey: QUERY_KEYS.contract.base }),
  });
};

export const useCreateContractMutation = () => useContractMutation(createContract);
export const useCreateResignationMutation = () => useContractMutation(createResignation);
export const useReissueLinkMutation = () => useContractMutation(reissueLink);
export const useCancelContractMutation = () => useContractMutation(cancelContract, '취소했습니다.');
export const useDeleteContractMutation = () => useContractMutation(deleteContract, '삭제했습니다.');
export const useSaveSealMutation = () => useContractMutation(saveSeal, '도장을 등록했습니다.');

interface DownloadVariables {
  id: number;
  filename: string;
  /** 직원 본인의 계약서 */
  mine?: boolean;
}

export const useDownloadContractMutation = () =>
  useMutation({
    mutationFn: ({ id, mine }: DownloadVariables) =>
      mine ? getMyContractPdf(id) : getContractPdf(id),
    onSuccess: (blob, { filename }) => downloadBlob(blob, filename),
    onError: showError,
  });

// ── 링크로 서명 (로그인 불필요) ─────────────────────────

export const useSignPageQuery = (token: string) =>
  useQuery({
    queryKey: QUERY_KEYS.contract.sign(token),
    queryFn: () => getSignPage(token),
    retry: false,
  });

export const useOpenContractMutation = (token: string) =>
  useMutation({ mutationFn: (password: string) => openContract(token, password) });

export const useSignContractMutation = (token: string) =>
  useMutation({
    mutationFn: (data: SignRequestDTO) => signContract(token, data),
    onError: showError,
  });
