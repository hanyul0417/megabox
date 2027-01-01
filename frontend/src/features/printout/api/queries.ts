import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  getMovieDurations,
  getUsherMovies,
  saveMovieDuration,
  saveUsherMovies,
  uploadShows,
} from './service';

import type { SaveMovieDurationDTO } from './dto';

import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';

export const useUsherMoviesQuery = () =>
  useQuery({ queryKey: QUERY_KEYS.printout.usherMovies(), queryFn: getUsherMovies });

export const useMovieDurationsQuery = () =>
  useQuery({ queryKey: QUERY_KEYS.printout.durations(), queryFn: getMovieDurations });

export const useSaveDurationsMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (changes: SaveMovieDurationDTO[]) => Promise.all(changes.map(saveMovieDuration)),
    onSuccess: () => toast.success('종료시간을 저장했습니다.'),
    onError: (error) => toast.error(getErrorMessage(error)),
    // 일부만 저장됐을 수도 있으므로 실패해도 다시 불러온다
    onSettled: () => qc.invalidateQueries({ queryKey: QUERY_KEYS.printout.durations() }),
  });
};

export const useUploadShowsMutation = () =>
  useMutation({
    mutationFn: uploadShows,
    onError: (error) => toast.error(getErrorMessage(error)),
  });

export const useSaveUsherMoviesMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: saveUsherMovies,
    onSuccess: async () => {
      // 새 값을 받은 뒤에 끝내서, 저장 직후 예전 시간으로 출력되지 않게 한다
      await qc.invalidateQueries({ queryKey: QUERY_KEYS.printout.usherMovies() });
      toast.success('마이너스 시간을 저장했습니다.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
};
