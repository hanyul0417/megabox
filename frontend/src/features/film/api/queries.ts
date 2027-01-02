import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  deleteFilm,
  deleteFilms,
  getFilms,
  saveFilm,
  updateFilms,
  updateSettlements,
} from './service';

import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';

export const useFilmsQuery = () =>
  useQuery({ queryKey: QUERY_KEYS.film.list(), queryFn: getFilms });

const useFilmMutation = <T>(mutationFn: (variables: T) => Promise<unknown>, message?: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => message && toast.success(message),
    onError: (error) => toast.error(getErrorMessage(error)),
    onSettled: () => qc.invalidateQueries({ queryKey: QUERY_KEYS.film.base }),
  });
};

export const useSaveFilmMutation = () => useFilmMutation(saveFilm, '영화를 저장했습니다.');
export const useDeleteFilmMutation = () => useFilmMutation(deleteFilm, '영화를 삭제했습니다.');
export const useUpdateFilmsMutation = () =>
  useFilmMutation(updateFilms, '선택한 영화를 바꿨습니다.');
export const useDeleteFilmsMutation = () =>
  useFilmMutation(deleteFilms, '선택한 영화를 삭제했습니다.');
/** 체크가 바로 바뀌므로 따로 알리지 않는다 */
export const useUpdateSettlementsMutation = () => useFilmMutation(updateSettlements);
