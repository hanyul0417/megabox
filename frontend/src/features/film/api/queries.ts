import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { deleteFilm, getFilms, saveFilm } from './service';

import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';

export const useFilmsQuery = () =>
  useQuery({
    queryKey: QUERY_KEYS.film.list(),
    queryFn: getFilms,
    // 출력물 화면에서 바꾼 마이너스 시간이 바로 보이게 한다
    staleTime: 0,
  });

const useFilmMutation = <T>(mutationFn: (variables: T) => Promise<unknown>, message: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => toast.success(message),
    onError: (error) => toast.error(getErrorMessage(error)),
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: QUERY_KEYS.film.base }),
        qc.invalidateQueries({ queryKey: QUERY_KEYS.printout.usherMovies() }),
      ]),
  });
};

export const useSaveFilmMutation = () => useFilmMutation(saveFilm, '영화를 저장했습니다.');
export const useDeleteFilmMutation = () => useFilmMutation(deleteFilm, '영화를 삭제했습니다.');
