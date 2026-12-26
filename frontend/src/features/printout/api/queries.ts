import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { getUsherMovies, saveUsherMovies, uploadUsherSchedule } from './service';

import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';

export const useUsherMoviesQuery = () =>
  useQuery({ queryKey: QUERY_KEYS.printout.usherMovies(), queryFn: getUsherMovies });

export const useUploadUsherScheduleMutation = () =>
  useMutation({
    mutationFn: uploadUsherSchedule,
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
