import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  createHandover,
  createHandoverComment,
  createHandoverPart,
  deleteHandover,
  deleteHandoverComment,
  deleteHandoverPart,
  getHandoverAdmins,
  getHandoverParts,
  getHandovers,
  setHandoverDate,
  setHandoverRead,
  setMyHandoverColor,
  updateHandover,
  updateHandoverComment,
} from './service';

import type { HandoverNoteRequestDTO } from './dto';

import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';

export const useHandoversQuery = (start: string, end: string) =>
  useQuery({
    queryKey: QUERY_KEYS.handover.list(start, end),
    queryFn: () => getHandovers(start, end),
    // 다른 관리자가 쓴 글과 댓글이 바로 보이도록 화면에 돌아올 때마다 새로 불러온다
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

export const useHandoverAdminsQuery = () =>
  useQuery({
    queryKey: QUERY_KEYS.handover.admins(),
    queryFn: getHandoverAdmins,
    // 다른 관리자가 바꾼 색도 바로 반영한다
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

export const useHandoverPartsQuery = () =>
  useQuery({
    queryKey: QUERY_KEYS.handover.parts(),
    queryFn: getHandoverParts,
    // 다른 관리자가 추가하거나 삭제한 파트도 바로 반영한다
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

const usePartMutation = <T>(mutationFn: (variables: T) => Promise<unknown>, message: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: QUERY_KEYS.handover.parts() });
      toast.success(message);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
};

export const useCreatePartMutation = () =>
  usePartMutation(createHandoverPart, '파트를 추가했습니다.');

export const useDeletePartMutation = () =>
  usePartMutation(deleteHandoverPart, '파트를 삭제했습니다.');

export const useSetMyColorMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: setMyHandoverColor,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: QUERY_KEYS.handover.admins() });
      toast.success('내 색상을 저장했습니다.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
};

/** 목록 갱신까지 끝나야 완료 처리되는 공통 mutation */
const useHandoverMutation = <T>(
  mutationFn: (variables: T) => Promise<unknown>,
  message?: string,
) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: QUERY_KEYS.handover.lists() });
      if (message) toast.success(message);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
};

/** id 가 있으면 수정, 없으면 새로 작성 */
export const useSaveHandoverMutation = (id?: number) =>
  useHandoverMutation(
    (data: HandoverNoteRequestDTO) =>
      id === undefined ? createHandover(data) : updateHandover(id, data),
    id === undefined ? '인수인계를 등록했습니다.' : '인수인계를 수정했습니다.',
  );

export const useSetHandoverDateMutation = () =>
  useHandoverMutation(setHandoverDate, '날짜를 변경했습니다.');

export const useDeleteHandoverMutation = () =>
  useHandoverMutation(deleteHandover, '인수인계를 삭제했습니다.');

export const useReadHandoverMutation = () => useHandoverMutation(setHandoverRead);

/** commentId 가 있으면 수정, 없으면 새 댓글 */
export const useSaveHandoverCommentMutation = (noteId: number, commentId?: number) =>
  useHandoverMutation((content: string) =>
    commentId === undefined
      ? createHandoverComment(noteId, content)
      : updateHandoverComment(commentId, content),
  );

export const useDeleteHandoverCommentMutation = () =>
  useHandoverMutation(deleteHandoverComment, '댓글을 삭제했습니다.');
