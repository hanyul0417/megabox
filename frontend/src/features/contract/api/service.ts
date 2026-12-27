import type {
  ContractDTO,
  ContractLinkDTO,
  ContractOptionsDTO,
  ContractSignaturesDTO,
  CreateContractRequestDTO,
  MyContractDTO,
  SealDTO,
  SignDocumentDTO,
  SignPageDTO,
  SignRequestDTO,
} from './dto';

import { apiClient } from '@/shared/api/apiClients';

const BASE = '/api/contracts';
/** PDF 를 만드는 요청은 기본 제한 시간(5초)보다 길게 기다린다 */
const PDF_TIMEOUT = 30_000;

const getPdf = (url: string) =>
  apiClient.get<Blob>({ url, responseType: 'blob', timeout: PDF_TIMEOUT });

export const getContracts = () => apiClient.get<ContractDTO[]>({ url: `${BASE}/` });
export const getOptions = () => apiClient.get<ContractOptionsDTO>({ url: `${BASE}/options` });
export const createContract = (data: CreateContractRequestDTO) =>
  apiClient.post<ContractLinkDTO>({ url: `${BASE}/`, data });
export const createResignation = (userId: number) =>
  apiClient.post<ContractLinkDTO>({ url: `${BASE}/resignations`, data: { user_id: userId } });
export const reissueLink = (id: number) =>
  apiClient.post<ContractLinkDTO>({ url: `${BASE}/${id}/link` });
export const cancelContract = (id: number) => apiClient.post<void>({ url: `${BASE}/${id}/cancel` });
export const deleteContract = (id: number) => apiClient.delete<void>({ url: `${BASE}/${id}` });
export const getContractPdf = (id: number) => getPdf(`${BASE}/${id}/pdf`);
export const getSignatures = (id: number) =>
  apiClient.get<ContractSignaturesDTO>({ url: `${BASE}/${id}/signatures` });

export const getSeal = () => apiClient.get<SealDTO | null>({ url: `${BASE}/seal` });
export const saveSeal = (image: string) =>
  apiClient.put<SealDTO>({ url: `${BASE}/seal`, data: { image } });

export const getMyContracts = () => apiClient.get<MyContractDTO[]>({ url: `${BASE}/me` });
export const getMyContractPdf = (id: number) => getPdf(`${BASE}/me/${id}/pdf`);

export const getSignPage = (token: string) =>
  apiClient.get<SignPageDTO>({ url: `${BASE}/sign/${token}` });
export const openContract = (token: string, password: string) =>
  apiClient.post<SignDocumentDTO>({ url: `${BASE}/sign/${token}/open`, data: { password } });
export const signContract = (token: string, data: SignRequestDTO) =>
  apiClient.post<SignDocumentDTO>({ url: `${BASE}/sign/${token}`, data, timeout: PDF_TIMEOUT });
