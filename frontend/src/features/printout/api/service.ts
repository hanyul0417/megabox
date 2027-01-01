import type { MovieDurationDTO, SaveMovieDurationDTO, ShowDTO, UsherMovieDTO } from './dto';

import { apiClient } from '@/shared/api/apiClients';

const BASE = '/api/printouts';

// interceptors.ts 의 multipart 변환 로직 사용 (data 객체 → FormData)
export const uploadShows = (file: File) =>
  apiClient.post<ShowDTO[]>({
    url: `${BASE}/usher/upload`,
    data: { file },
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60_000,
  });

export const getMovieDurations = () =>
  apiClient.get<MovieDurationDTO[]>({ url: `${BASE}/durations` });

export const saveMovieDuration = (data: SaveMovieDurationDTO) =>
  apiClient.put<void>({ url: `${BASE}/durations`, data });

export const getUsherMovies = () => apiClient.get<UsherMovieDTO[]>({ url: `${BASE}/usher/movies` });

export const saveUsherMovies = (movies: UsherMovieDTO[]) =>
  apiClient.put<void>({ url: `${BASE}/usher/movies`, data: { movies } });
