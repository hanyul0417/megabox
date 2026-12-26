import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  createSharedFolder,
  deleteSharedFile,
  deleteSharedFolder,
  downloadSharedFile,
  getSharedFiles,
  getSharedFolders,
  moveSharedFiles,
  renameSharedFolder,
  uploadSharedFile,
} from './service';

import type { SharedFileDTO } from './dto';

import { getErrorMessage } from '@/shared/api/error';
import { QUERY_KEYS } from '@/shared/api/queryKeys';

export const useSharedFilesQuery = () =>
  useQuery({ queryKey: QUERY_KEYS.sharedFiles.list(), queryFn: getSharedFiles });

export const useUploadSharedFileMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: uploadSharedFile,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEYS.sharedFiles.list() });
      toast.success('파일이 저장되었습니다.');
    },
    onError: () => toast.error('파일 업로드에 실패했습니다.'),
  });
};

export const useDownloadSharedFileMutation = () =>
  useMutation({
    mutationFn: (file: SharedFileDTO) => downloadSharedFile(file.id),
    onSuccess: (blob, file) => {
      const url = URL.createObjectURL(blob);
      Object.assign(document.createElement('a'), {
        href: url,
        download: file.original_filename,
      }).click();
      URL.revokeObjectURL(url);
    },
    onError: () => toast.error('다운로드에 실패했습니다.'),
  });

export const useDeleteSharedFileMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteSharedFile,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEYS.sharedFiles.list() });
      toast.success('파일이 삭제되었습니다.');
    },
    onError: () => toast.error('파일 삭제에 실패했습니다.'),
  });
};

export const useMoveSharedFilesMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: moveSharedFiles,
    onSuccess: (_, { file_ids }) => {
      void qc.invalidateQueries({ queryKey: QUERY_KEYS.sharedFiles.list() });
      toast.success(`파일 ${file_ids.length}개를 옮겼습니다.`);
    },
    onError: () => toast.error('파일 이동에 실패했습니다.'),
  });
};

// ── 폴더 ──────────────────────────────────────────────────────────────────
export const useSharedFoldersQuery = () =>
  useQuery({ queryKey: QUERY_KEYS.sharedFiles.folders(), queryFn: getSharedFolders });

/** id 가 있으면 이름 변경, 없으면 새 폴더 생성 */
export const useSaveSharedFolderMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id?: number; name: string }) =>
      id === undefined ? createSharedFolder(name) : renameSharedFolder({ id, name }),
    // 새 폴더를 곧바로 선택할 수 있도록 목록 갱신이 끝난 뒤 완료 처리한다
    onSuccess: async (_, { id }) => {
      await qc.invalidateQueries({ queryKey: QUERY_KEYS.sharedFiles.folders() });
      toast.success(id === undefined ? '폴더를 만들었습니다.' : '폴더 이름을 바꿨습니다.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
};

export const useDeleteSharedFolderMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteSharedFolder,
    onSuccess: () => toast.success('폴더가 삭제되었습니다.'),
    onError: (error) => toast.error(getErrorMessage(error)),
    // 실패해도 갱신한다 — 다른 관리자가 파일을 넣거나 뺀 경우 확인창의 개수가 바로 맞춰진다
    onSettled: () => void qc.invalidateQueries({ queryKey: QUERY_KEYS.sharedFiles.base }),
  });
};
