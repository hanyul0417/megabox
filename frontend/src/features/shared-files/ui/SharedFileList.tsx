import { Download, Folder, FolderInput, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';

import {
  useDeleteSharedFileMutation,
  useDownloadSharedFileMutation,
  useSharedFilesQuery,
  useSharedFoldersQuery,
} from '../api/queries';
import { filterFiles, type FolderView } from '../model/filterFiles';

import FolderBar from './FolderBar';
import MoveFilesDialog from './MoveFilesDialog';

import type { SharedFileDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import { Input } from '@/shared/components/ui/input';
import { Spinner } from '@/shared/components/ui/spinner';
import { formatFileSize } from '@/shared/lib/file';

interface SharedFileListProps {
  view: FolderView;
  onViewChange: (view: FolderView) => void;
}

const SharedFileList = ({ view, onViewChange }: SharedFileListProps) => {
  const { data: files = [], isLoading, isError, refetch } = useSharedFilesQuery();
  const { data: folders = [] } = useSharedFoldersQuery();
  const downloadMutation = useDownloadSharedFileMutation();
  const deleteMutation = useDeleteSharedFileMutation();

  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<number>>(new Set());
  const [moveTargets, setMoveTargets] = useState<SharedFileDTO[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<SharedFileDTO | null>(null);

  const isSearching = search.trim() !== '';
  const visibleFiles = filterFiles(files, view, search);
  // 화면에 보이는 파일만 이동 대상으로 삼는다
  const selectedFiles = visibleFiles.filter((file) => selectedIds.has(file.id));
  const isAllSelected = visibleFiles.length > 0 && selectedFiles.length === visibleFiles.length;

  const handleViewChange = (next: FolderView) => {
    setSearch('');
    setSelectedIds(new Set());
    onViewChange(next);
  };

  const toggleFile = (id: number) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const toggleAll = () =>
    setSelectedIds(isAllSelected ? new Set() : new Set(visibleFiles.map((file) => file.id)));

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

  return (
    <div className="space-y-3">
      {/* 검색 */}
      <div className="relative">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="파일 검색"
          className="bg-white pl-9"
          placeholder="파일명, 설명으로 검색..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <FolderBar
        folders={folders}
        files={files}
        view={view}
        onViewChange={handleViewChange}
        isSearching={isSearching}
      />

      {visibleFiles.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          {isSearching ? '검색 결과가 없습니다.' : '저장된 파일이 없습니다.'}
        </p>
      ) : (
        <div className="rounded-xl border border-gray-200">
          {/* 선택 */}
          <div className="flex min-h-12 items-center gap-3 border-b border-gray-200 bg-gray-50 px-4 first:rounded-t-xl">
            <label className="flex cursor-pointer items-center gap-3 text-xs font-medium text-muted-foreground">
              <Checkbox
                className="bg-white"
                checked={isAllSelected ? true : selectedFiles.length > 0 ? 'indeterminate' : false}
                onCheckedChange={toggleAll}
              />
              {selectedFiles.length > 0
                ? `${selectedFiles.length}개 선택`
                : `전체 선택 (${visibleFiles.length})`}
            </label>
            {selectedFiles.length > 0 && (
              <Button size="sm" className="ml-auto" onClick={() => setMoveTargets(selectedFiles)}>
                <FolderInput className="size-4" />
                이동
              </Button>
            )}
          </div>

          <ul className="divide-y divide-gray-100">
            {visibleFiles.map((file) => {
              const isDownloading =
                downloadMutation.isPending && downloadMutation.variables.id === file.id;
              const folderName = folders.find((folder) => folder.id === file.folder_id)?.name;
              return (
                <li key={file.id} className="flex items-start gap-3 px-4 py-3.5">
                  <Checkbox
                    className="mt-0.5"
                    aria-label={`${file.original_filename} 선택`}
                    checked={selectedIds.has(file.id)}
                    onCheckedChange={() => toggleFile(file.id)}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="break-anywhere text-sm font-semibold text-gray-900">
                      {file.original_filename}
                    </p>
                    {file.description && (
                      <p className="break-anywhere mt-0.5 text-sm whitespace-pre-line text-gray-600">
                        {file.description}
                      </p>
                    )}
                    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground tabular-nums">
                      <span className="flex min-w-0 items-center gap-1">
                        <Folder className="size-3 shrink-0" />
                        <span className="break-anywhere">{folderName ?? '미분류'}</span>
                      </span>
                      <span>
                        · {file.created_at.slice(0, 10)} · {formatFileSize(file.file_size)}
                      </span>
                    </p>
                  </div>
                  <div className="-mr-2 flex shrink-0">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => downloadMutation.mutate(file)}
                      disabled={downloadMutation.isPending}
                      aria-label={`${file.original_filename} 다운로드`}
                      title="다운로드"
                    >
                      {isDownloading ? (
                        <Spinner className="size-4" />
                      ) : (
                        <Download className="size-4" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setMoveTargets([file])}
                      aria-label={`${file.original_filename} 이동`}
                      title="이동"
                    >
                      <FolderInput className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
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
        </div>
      )}

      {moveTargets.length > 0 && (
        <MoveFilesDialog
          files={moveTargets}
          onMoved={() => setSelectedIds(new Set())}
          onClose={() => setMoveTargets([])}
        />
      )}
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
    </div>
  );
};

export default SharedFileList;
