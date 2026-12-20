import type { ShowtimeResponseDTO } from './dto';

import { apiClient } from '@/shared/api/apiClients';

export const getShowtimes = (date?: string) =>
  apiClient.get<ShowtimeResponseDTO>({
    url: '/api/showtime',
    params: date ? { date } : undefined,
  });
