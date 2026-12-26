import type {
  DistributorDTO,
  SaveDistributorRequestDTO,
  UploadDistributorsResponseDTO,
} from './dto';

import { apiClient } from '@/shared/api/apiClients';

const BASE = '/api/accounting/distributors';
/** 기본 5초로는 큰 엑셀 처리가 끊길 수 있음 */
const EXCEL_TIMEOUT = 60_000;

export const getDistributors = () => apiClient.get<DistributorDTO[]>({ url: BASE });

export const saveDistributor = ({ id, data }: { id?: number; data: SaveDistributorRequestDTO }) =>
  id === undefined
    ? apiClient.post<DistributorDTO>({ url: BASE, data })
    : apiClient.put<DistributorDTO>({ url: `${BASE}/${id}`, data });

export const deleteDistributor = (id: number) => apiClient.delete<void>({ url: `${BASE}/${id}` });

export const downloadDistributorTemplate = () =>
  apiClient.get<Blob>({ url: `${BASE}/template`, responseType: 'blob', timeout: EXCEL_TIMEOUT });

// interceptors.ts 의 multipart 변환 로직 사용 (data 객체 → FormData)
export const uploadDistributors = (file: File) =>
  apiClient.post<UploadDistributorsResponseDTO>({
    url: `${BASE}/upload`,
    data: { file },
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: EXCEL_TIMEOUT,
  });
