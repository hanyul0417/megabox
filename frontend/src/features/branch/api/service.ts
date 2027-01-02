import type {
  BranchMessageListDTO,
  BranchPersonDTO,
  BranchRoomDTO,
  BranchUnreadDTO,
  ChangeStatusDTO,
  DevRequestDTO,
  SaveDevRequestDTO,
} from './dto';

import { apiClient } from '@/shared/api/apiClients';

const BASE = '/api/branch';
/** 기본 5초로는 큰 파일 전송이 끊길 수 있다 */
const TRANSFER_TIMEOUT = 120_000;

const upload = (url: string, file: File) =>
  apiClient.post<void>({
    url,
    data: { file },
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: TRANSFER_TIMEOUT,
  });

export const getBranchUnread = () => apiClient.get<BranchUnreadDTO>({ url: `${BASE}/unread` });

export const getBranchFile = (id: number) =>
  apiClient.get<Blob>({
    url: `${BASE}/files/${id}`,
    responseType: 'blob',
    timeout: TRANSFER_TIMEOUT,
  });

// 개발의뢰
export const getDevRequests = (closed: boolean) =>
  apiClient.get<DevRequestDTO[]>({ url: `${BASE}/requests`, params: { closed } });

export const getDevRequest = (id: number) =>
  apiClient.get<DevRequestDTO>({ url: `${BASE}/requests/${id}` });

export const createDevRequest = (data: SaveDevRequestDTO) =>
  apiClient.post<DevRequestDTO>({ url: `${BASE}/requests`, data });

export const updateDevRequest = (id: number, data: SaveDevRequestDTO) =>
  apiClient.put<DevRequestDTO>({ url: `${BASE}/requests/${id}`, data });

export const deleteDevRequest = (id: number) =>
  apiClient.delete<void>({ url: `${BASE}/requests/${id}` });

export const changeDevRequestStatus = ({ id, data }: { id: number; data: ChangeStatusDTO }) =>
  apiClient.patch<DevRequestDTO>({ url: `${BASE}/requests/${id}/status`, data });

export const addDevRequestFile = (id: number, file: File) =>
  upload(`${BASE}/requests/${id}/files`, file);

export const deleteDevRequestFile = (id: number, fileId: number) =>
  apiClient.delete<void>({ url: `${BASE}/requests/${id}/files/${fileId}` });

// 1:1 채팅
export const getBranchPeople = () => apiClient.get<BranchPersonDTO[]>({ url: `${BASE}/people` });

export const getBranchPhoto = (filename: string) =>
  apiClient.get<Blob>({ url: `${BASE}/photos/${filename}`, responseType: 'blob' });

export const getBranchRooms = () => apiClient.get<BranchRoomDTO[]>({ url: `${BASE}/rooms` });

export const openBranchRoom = (userId: number) =>
  apiClient.post<{ thread_id: number }>({ url: `${BASE}/rooms`, data: { user_id: userId } });

// 댓글(의뢰 id), 전체 채팅(0), 1:1 채팅(음수)
export const getBranchMessages = (threadId: number, limit: number) =>
  apiClient.get<BranchMessageListDTO>({
    url: `${BASE}/threads/${threadId}/messages`,
    params: { limit },
  });

export const sendBranchMessage = (threadId: number, content: string) =>
  apiClient.post<void>({ url: `${BASE}/threads/${threadId}/messages`, data: { content } });

export const sendBranchFile = (threadId: number, file: File) =>
  upload(`${BASE}/threads/${threadId}/files`, file);

export const markBranchRead = (threadId: number, messageId: number) =>
  apiClient.post<void>({
    url: `${BASE}/threads/${threadId}/read`,
    data: { message_id: messageId },
  });

export const deleteBranchMessage = (id: number) =>
  apiClient.delete<void>({ url: `${BASE}/messages/${id}` });
