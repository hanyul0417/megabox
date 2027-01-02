import type { FilmListDTO, SaveFilmRequestDTO, UpdateFilmsRequestDTO } from './dto';

import { apiClient } from '@/shared/api/apiClients';

const BASE = '/api/films';

export const getFilms = () => apiClient.get<FilmListDTO>({ url: BASE });

export const saveFilm = ({ id, data }: { id?: number; data: SaveFilmRequestDTO }) =>
  id === undefined
    ? apiClient.post<void>({ url: BASE, data })
    : apiClient.put<void>({ url: `${BASE}/${id}`, data });

export const updateFilms = (data: UpdateFilmsRequestDTO) =>
  apiClient.patch<void>({ url: BASE, data });

export const deleteFilms = (ids: number[]) =>
  apiClient.post<void>({ url: `${BASE}/delete`, data: { ids } });

export const updateSettlements = ({
  filmId,
  ...data
}: {
  filmId: number;
  /** 주의 첫날 YYYY-MM-DD */
  weeks: string[];
  done: boolean;
}) => apiClient.put<void>({ url: `${BASE}/${filmId}/settlements`, data });

export const deleteFilm = (id: number) => apiClient.delete<void>({ url: `${BASE}/${id}` });
