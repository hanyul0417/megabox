import type { FilmListDTO, SaveFilmRequestDTO } from './dto';

import { apiClient } from '@/shared/api/apiClients';

const BASE = '/api/films';

export const getFilms = () => apiClient.get<FilmListDTO>({ url: BASE });

export const saveFilm = ({ id, data }: { id?: number; data: SaveFilmRequestDTO }) =>
  id === undefined
    ? apiClient.post<void>({ url: BASE, data })
    : apiClient.put<void>({ url: `${BASE}/${id}`, data });

export const deleteFilm = (id: number) => apiClient.delete<void>({ url: `${BASE}/${id}` });
