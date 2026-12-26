import { Download, FileText, Trash2 } from 'lucide-react';
import { useState } from 'react';

import {
  useDeleteSharedFileMutation,
  useDownloadSharedFileMutation,
  useSharedFilesQuery,
} from '../api/queries';

import type { SharedFileDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import { Spinner } from '@/shared/components/ui/spinner';
import { formatFileSize } from '@/shared/lib/file';

const SharedFileList = () => {
  const { data: files = [], isLoading, isError, refetch } = useSharedFilesQuery();
  const downloadMutation = useDownloadSharedFileMutation();
  const deleteMutation = useDeleteSharedFileMutation();
  const [deleteTarget, setDeleteTarget] = useState<SharedFileDTO | null>(null);

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteMutation.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-sm text-muted-foreground">
        파일 목록을 불러오지 못했습니다.
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          다시 시도
        </Button>
      </div>
    );
  }

  if (files.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">저장된 파일이 없습니다.</p>
    );
  }

  return (
    <>
      <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
        {files.map((file) => {
          const isDownloading =
            downloadMutation.isPending && downloadMutation.variables.id === file.id;
          return (
            <li key={file.id} className="flex items-start gap-3 px-4 py-3.5">
              <FileText className="mt-0.5 size-5 shrink-0 text-mega-secondary" />
              <div className="min-w-0 flex-1">
                <p className="break-anywhere text-sm font-semibold text-gray-900">
                  {file.original_filename}
                </p>
                {file.description && (
                  <p className="break-anywhere mt-0.5 text-sm whitespace-pre-line text-gray-600">
                    {file.description}
                  </p>
                )}
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                  {file.created_at.slice(0, 10)} · {formatFileSize(file.file_size)}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => downloadMutation.mutate(file)}
                  disabled={downloadMutation.isPending}
                  aria-label={`${file.original_filename} 다운로드`}
                  title="다운로드"
                >
                  {isDownloading ? <Spinner className="size-4" /> : <Download className="size-4" />}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDeleteTarget(file)}
                  className="text-gray-400 hover:bg-red-50 hover:text-red-500"
                  aria-label={`${file.original_filename} 삭제`}
                  title="삭제"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="파일을 삭제하시겠습니까?"
        description={`${deleteTarget?.original_filename ?? ''} 파일이 삭제되며 되돌릴 수 없습니다.`}
        confirmLabel="삭제"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
};

export default SharedFileList;
