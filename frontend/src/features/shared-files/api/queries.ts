import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { deleteSharedFile, downloadSharedFile, getSharedFiles, uploadSharedFile } from './service';

import type { SharedFileDTO } from './dto';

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
