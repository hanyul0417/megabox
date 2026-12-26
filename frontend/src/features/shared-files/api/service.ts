import type { SharedFileDTO, UploadSharedFileRequestDTO } from './dto';

import { apiClient } from '@/shared/api/apiClients';

const BASE = '/api/files';
/** 기본 5초로는 큰 파일 전송이 끊길 수 있음 (nginx 제한 시간과 동일) */
const TRANSFER_TIMEOUT = 120_000;

export const getSharedFiles = () => apiClient.get<SharedFileDTO[]>({ url: `${BASE}/` });

// interceptors.ts 의 multipart 변환 로직 사용 (data 객체 → FormData)
export const uploadSharedFile = (data: UploadSharedFileRequestDTO) =>
  apiClient.post<SharedFileDTO>({
    url: `${BASE}/`,
    data,
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: TRANSFER_TIMEOUT,
  });

export const downloadSharedFile = (id: number) =>
  apiClient.get<Blob>({
    url: `${BASE}/${id}/download`,
    responseType: 'blob',
    timeout: TRANSFER_TIMEOUT,
  });

export const deleteSharedFile = (id: number) => apiClient.delete<void>({ url: `${BASE}/${id}` });
