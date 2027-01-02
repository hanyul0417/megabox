import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  addDevRequestFile,
  changeDevRequestStatus,
  createDevRequest,
  deleteBranchMessage,
  deleteDevRequest,
  deleteDevRequestFile,
  getBranchFile,
  getBranchMessages,
  getBranchPeople,
  getBranchPhoto,
  getBranchRooms,
  getBranchUnread,
  getDevRequest,
  getDevRequests,
  markBranchRead,
  openBranchRoom,
  sendBranchFile,
  sendBranchMessage,
  updateDevRequest,
} from './service';

import type { BranchFileDTO, SaveDevRequestDTO } from './dto';

import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';
import { downloadBlob } from '@/shared/lib/file';

const KEYS = QUERY_KEYS.branch;
/** 상대 지점은 다른 서버에 접속해 있어 실시간 연결 대신 주기적으로 새로 읽는다 */
const MESSAGE_INTERVAL = 4_000;
const UNREAD_INTERVAL = 30_000;

const showError = (error: Error) => toast.error(getErrorMessage(error));

export const useBranchUnreadQuery = () =>
  useQuery({
    queryKey: KEYS.unread(),
    queryFn: getBranchUnread,
    refetchInterval: UNREAD_INTERVAL,
  });

// ── 개발의뢰 ──────────────────────────────────────────────────────────────
export const useDevRequestsQuery = (closed: boolean) =>
  useQuery({
    queryKey: KEYS.requests(closed),
    queryFn: () => getDevRequests(closed),
    refetchInterval: UNREAD_INTERVAL,
  });

export const useDevRequestQuery = (id: number) =>
  useQuery({
    queryKey: KEYS.request(id),
    queryFn: () => getDevRequest(id),
    refetchInterval: UNREAD_INTERVAL,
  });

interface SaveDevRequestVariables {
  /** 있으면 수정 */
  id?: number;
  data: SaveDevRequestDTO;
  newFiles: File[];
  removedFileIds: number[];
}

/** 의뢰를 저장한 뒤 파일을 하나씩 올린다. 파일만 실패하면 의뢰는 남기고 알려준다 */
export const useSaveDevRequestMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data, newFiles, removedFileIds }: SaveDevRequestVariables) => {
      const request = await (id === undefined
        ? createDevRequest(data)
        : updateDevRequest(id, data));
      try {
        for (const fileId of removedFileIds) await deleteDevRequestFile(request.id, fileId);
        for (const file of newFiles) await addDevRequestFile(request.id, file);
      } catch (error) {
        toast.error(`의뢰는 저장했지만 파일을 처리하지 못했습니다. ${getErrorMessage(error)}`);
      }
      return request;
    },
    onSuccess: (_, { id }) =>
      toast.success(id === undefined ? '의뢰를 등록했습니다.' : '의뢰를 수정했습니다.'),
    onError: showError,
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.base }),
  });
};

export const useDeleteDevRequestMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteDevRequest,
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: KEYS.request(id) });
      qc.removeQueries({ queryKey: KEYS.messages(id) });
      void qc.invalidateQueries({ queryKey: KEYS.requestLists() });
      void qc.invalidateQueries({ queryKey: KEYS.unread() });
      toast.success('의뢰를 삭제했습니다.');
    },
    onError: showError,
  });
};

export const useChangeStatusMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: changeDevRequestStatus,
    onSuccess: () => toast.success('상태를 변경했습니다.'),
    onError: showError,
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.base }),
  });
};

// ── 첨부파일 ──────────────────────────────────────────────────────────────
/** 파일은 바뀌지 않으므로 한 번 받으면 다시 받지 않는다 */
export const useBranchImageQuery = (file: BranchFileDTO) =>
  useQuery({
    queryKey: KEYS.file(file.id),
    queryFn: () => getBranchFile(file.id),
    enabled: file.is_image,
    staleTime: Infinity,
  });

export const useDownloadBranchFileMutation = () =>
  useMutation({
    mutationFn: (file: BranchFileDTO) => getBranchFile(file.id),
    onSuccess: (blob, file) => downloadBlob(blob, file.filename),
    onError: () => toast.error('다운로드에 실패했습니다.'),
  });

// ── 채팅방 ────────────────────────────────────────────────────────────────
export const useBranchRoomsQuery = () =>
  useQuery({
    queryKey: KEYS.rooms(),
    queryFn: getBranchRooms,
    refetchInterval: MESSAGE_INTERVAL,
  });

export const useBranchPeopleQuery = () =>
  useQuery({ queryKey: KEYS.people(), queryFn: getBranchPeople });

/** 사진을 바꾸면 파일명도 바뀌므로 한 번 받으면 다시 받지 않는다 */
export const useBranchPhotoQuery = (filename: string | null) =>
  useQuery({
    queryKey: KEYS.photo(filename ?? ''),
    queryFn: () => getBranchPhoto(filename ?? ''),
    enabled: !!filename,
    staleTime: Infinity,
    retry: false,
  });

export const useOpenRoomMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: openBranchRoom,
    // 방을 열 때 상대 이름이 바로 보이도록 목록 갱신이 끝난 뒤 완료한다
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.rooms() }),
    onError: showError,
  });
};

// ── 댓글과 채팅 ───────────────────────────────────────────────────────────
export const useBranchMessagesQuery = (threadId: number, limit: number) =>
  useQuery({
    queryKey: [...KEYS.messages(threadId), limit],
    queryFn: () => getBranchMessages(threadId, limit),
    refetchInterval: MESSAGE_INTERVAL,
    placeholderData: keepPreviousData,
  });

export const useSendMessageMutation = (threadId: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (message: string | File) =>
      typeof message === 'string'
        ? sendBranchMessage(threadId, message)
        : sendBranchFile(threadId, message),
    onError: showError,
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.messages(threadId) }),
  });
};

export const useDeleteMessageMutation = (threadId: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteBranchMessage,
    onError: showError,
    onSettled: () => qc.invalidateQueries({ queryKey: KEYS.messages(threadId) }),
  });
};

/** 실패해도 다음에 읽을 때 맞춰지므로 알리지 않는다 */
export const useMarkReadMutation = (threadId: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (messageId: number) => markBranchRead(threadId, messageId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEYS.unread() });
      void qc.invalidateQueries({ queryKey: KEYS.requestLists() });
      void qc.invalidateQueries({ queryKey: KEYS.rooms() });
    },
  });
};
