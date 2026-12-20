import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { getShowtimes } from './service';

export const showtimeKeys = {
  all: ['showtime'] as const,
  byDate: (date: string | null) => [...showtimeKeys.all, date ?? 'today'] as const,
};

/** 상영시간표 — 서버가 5분 캐시하므로 같은 주기로 다시 불러온다 */
export const useShowtimesQuery = (date: string | null) =>
  useQuery({
    queryKey: showtimeKeys.byDate(date),
    queryFn: () => getShowtimes(date ?? undefined),
    staleTime: 1000 * 60 * 5,
    refetchInterval: 1000 * 60 * 5,
    placeholderData: keepPreviousData,
  });
