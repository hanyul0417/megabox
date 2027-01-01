import type {
  HandoverAdminDTO,
  HandoverCommentDTO,
  HandoverNoteDTO,
  HandoverNoteRequestDTO,
  HandoverPartDTO,
} from './dto';

import { apiClient } from '@/shared/api/apiClients';

const BASE = '/api/handovers';

export const getHandovers = (start: string, end: string) =>
  apiClient.get<HandoverNoteDTO[]>({ url: `${BASE}/`, params: { start, end } });

export const getHandoverAdmins = () => apiClient.get<HandoverAdminDTO[]>({ url: `${BASE}/admins` });

export const getHandoverParts = () => apiClient.get<HandoverPartDTO[]>({ url: `${BASE}/parts` });

export const createHandoverPart = (name: string) =>
  apiClient.post<HandoverPartDTO>({ url: `${BASE}/parts`, data: { name } });

export const deleteHandoverPart = (id: number) =>
  apiClient.delete<void>({ url: `${BASE}/parts/${id}` });

export const setMyHandoverColor = (color: string) =>
  apiClient.put<void>({ url: `${BASE}/my-color`, data: { color } });

export const createHandover = (data: HandoverNoteRequestDTO) =>
  apiClient.post<HandoverNoteDTO>({ url: `${BASE}/`, data });

export const updateHandover = (id: number, data: HandoverNoteRequestDTO) =>
  apiClient.patch<HandoverNoteDTO>({ url: `${BASE}/${id}`, data });

/** 작성자가 아니어도 날짜는 바꿀 수 있다 */
export const setHandoverDate = ({ id, date }: { id: number; date: string }) =>
  apiClient.put<void>({ url: `${BASE}/${id}/date`, data: { handover_date: date } });

export const deleteHandover = (id: number) => apiClient.delete<void>({ url: `${BASE}/${id}` });

export const setHandoverRead = ({ id, read }: { id: number; read: boolean }) =>
  apiClient.put<void>({ url: `${BASE}/${id}/read`, data: { read } });

// 댓글
export const createHandoverComment = (noteId: number, content: string) =>
  apiClient.post<HandoverCommentDTO>({ url: `${BASE}/${noteId}/comments`, data: { content } });

export const updateHandoverComment = (id: number, content: string) =>
  apiClient.patch<HandoverCommentDTO>({ url: `${BASE}/comments/${id}`, data: { content } });

export const deleteHandoverComment = (id: number) =>
  apiClient.delete<void>({ url: `${BASE}/comments/${id}` });
