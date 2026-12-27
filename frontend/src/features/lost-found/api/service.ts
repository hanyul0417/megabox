import type {
  FoundItemDTO,
  LostReportDTO,
  ReturnFoundItemRequestDTO,
  SaveFoundItemRequestDTO,
  SaveLostReportRequestDTO,
  StaffDTO,
} from './dto';

import { apiClient } from '@/shared/api/apiClients';

const BASE = '/api/lost-found';

export const getStaff = () => apiClient.get<StaffDTO[]>({ url: `${BASE}/staff` });

export const getFoundItems = (done: boolean, q: string) =>
  apiClient.get<FoundItemDTO[]>({ url: `${BASE}/found`, params: { done, q } });

export const createFoundItem = (data: SaveFoundItemRequestDTO) =>
  apiClient.post<FoundItemDTO>({ url: `${BASE}/found`, data });

export const updateFoundItem = ({ id, data }: { id: number; data: SaveFoundItemRequestDTO }) =>
  apiClient.put<void>({ url: `${BASE}/found/${id}`, data });

export const deleteFoundItem = (id: number) =>
  apiClient.delete<void>({ url: `${BASE}/found/${id}` });

export const returnFoundItem = ({ id, data }: { id: number; data: ReturnFoundItemRequestDTO }) =>
  apiClient.post<void>({ url: `${BASE}/found/${id}/return`, data });

export const cancelReturn = (id: number) =>
  apiClient.delete<void>({ url: `${BASE}/found/${id}/return` });

export const getLostReports = (done: boolean, q: string) =>
  apiClient.get<LostReportDTO[]>({ url: `${BASE}/reports`, params: { done, q } });

export const saveLostReport = ({ id, data }: { id?: number; data: SaveLostReportRequestDTO }) =>
  id === undefined
    ? apiClient.post<void>({ url: `${BASE}/reports`, data })
    : apiClient.put<void>({ url: `${BASE}/reports/${id}`, data });

export const resolveLostReport = ({ id, resolved }: { id: number; resolved: boolean }) =>
  apiClient.put<void>({ url: `${BASE}/reports/${id}/resolved`, data: { resolved } });

export const deleteLostReport = (id: number) =>
  apiClient.delete<void>({ url: `${BASE}/reports/${id}` });
