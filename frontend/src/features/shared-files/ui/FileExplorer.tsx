import {
  ChevronRight,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';

import {
  useDeleteSharedFileMutation,
  useDownloadSharedFileMutation,
  useMoveSharedFilesMutation,
  useSharedFilesQuery,
  useSharedFoldersQuery,
} from '../api/queries';
import { getVisibleItems } from '../model/filterFiles';

import DeleteFolderDialog from './DeleteFolderDialog';
import FileDetailDialog from './FileDetailDialog';
import FileRow from './FileRow';
import FolderNameDialog from './FolderNameDialog';
import FolderRow from './FolderRow';
import MoveFilesDialog from './MoveFilesDialog';
import { ROW_GRID, WIDE_CELL } from './rowStyles';

import type { SharedFileDTO, SharedFolderDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import { Input } from '@/shared/components/ui/input';
import { Spinner } from '@/shared/components/ui/spinner';
import { cn } from '@/shared/lib/utils';

const UNFILED = '미분류';

type OpenDialog =
  | { type: 'create' }
  | { type: 'rename' | 'deleteFolder'; folder: SharedFolderDTO }
  | { type: 'detail' | 'deleteFile'; file: SharedFileDTO }
  | { type: 'move'; files: SharedFileDTO[] };

interface FileExplorerProps {
  /** 열려 있는 폴더. null 이면 첫 화면(폴더들 + 미분류 파일) */
  folderId: number | null;
  onOpenFolder: (folderId: number | null) => void;
}

/** 저장된 파일을 폴더처럼 열어 보는 화면 */
const FileExplorer = ({ folderId, onOpenFolder }: FileExplorerProps) => {
  const filesQuery = useSharedFilesQuery();
  const foldersQuery = useSharedFoldersQuery();
  const files = filesQuery.data ?? [];
  const folders = foldersQuery.data ?? [];
  const downloadMutation = useDownloadSharedFileMutation();
  const deleteMutation = useDeleteSharedFileMutation();
  const moveMutation = useMoveSharedFilesMutation();

  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<number>>(new Set());
  const [draggedIds, setDraggedIds] = useState<number[]>([]);
  const [isOverRoot, setIsOverRoot] = useState(false);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);

  if (filesQuery.isLoading || foldersQuery.isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }

  if (filesQuery.isError || foldersQuery.isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-sm text-muted-foreground">
        파일 목록을 불러오지 못했습니다.
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void filesQuery.refetch();
            void foldersQuery.refetch();
          }}
        >
          다시 시도
        </Button>
      </div>
    );
  }

  const isSearching = search.trim() !== '';
  // 다른 관리자가 지운 폴더 주소로 들어오면 첫 화면을 보여준다
  const current = folders.find((folder) => folder.id === folderId);
  const visible = getVisibleItems(folders, files, current?.id ?? null, search);
  // 화면에 보이는 파일만 이동 대상으로 삼는다
  const selectedFiles = visible.files.filter((file) => selectedIds.has(file.id));
  const isAllSelected = visible.files.length > 0 && selectedFiles.length === visible.files.length;
  const isEmpty = visible.folders.length === 0 && visible.files.length === 0;

  const countFiles = (id: number) => files.filter((file) => file.folder_id === id).length;
  const getFolderName = (id: number | null) =>
    folders.find((folder) => folder.id === id)?.name ?? UNFILED;
  const isDownloading = (file: SharedFileDTO) =>
    downloadMutation.isPending && downloadMutation.variables.id === file.id;
  const closeDialog = () => setDialog(null);
  const clearSelection = () => setSelectedIds(new Set());

  const openFolder = (id: number | null) => {
    setSearch('');
    clearSelection();
    onOpenFolder(id);
  };

  const toggleFile = (id: number) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  // 선택된 파일을 끌면 선택한 파일 전체를, 아니면 그 파일만 옮긴다
  const startDrag = (file: SharedFileDTO) =>
    setDraggedIds(selectedIds.has(file.id) ? selectedFiles.map(({ id }) => id) : [file.id]);

  const dropTo = (targetId: number | null) => {
    // 이미 그 폴더에 있는 파일은 뺀다
    const ids = files
      .filter((file) => draggedIds.includes(file.id) && file.folder_id !== targetId)
      .map(({ id }) => id);
    setDraggedIds([]);
    setIsOverRoot(false);
    if (ids.length > 0) {
      moveMutation.mutate({ file_ids: ids, folder_id: targetId }, { onSuccess: clearSelection });
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200">
      {/* 위치 + 폴더 작업 */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-gray-200 bg-gray-50 px-3 py-2">
        <nav aria-label="현재 위치" className="flex min-w-0 flex-1 items-center gap-0.5 text-sm">
          {current && !isSearching ? (
            <>
              <button
                type="button"
                onClick={() => openFolder(null)}
                onDragOver={(e) => {
                  if (draggedIds.length === 0) return;
                  e.preventDefault();
                  setIsOverRoot(true);
                }}
                onDragLeave={() => setIsOverRoot(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  dropTo(null);
                }}
                className={cn(
                  'shrink-0 rounded-md px-2 py-1.5 font-medium text-mega-secondary hover:bg-mega-light',
                  isOverRoot && 'bg-mega-light ring-1 ring-mega-secondary',
                )}
              >
                자료실
              </button>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-gray-400" />
              <span className="flex min-w-0 items-center gap-1.5 px-1.5 font-semibold text-gray-900">
                <FolderOpen aria-hidden className="size-4 shrink-0 text-mega-secondary" />
                <span className="truncate">{current.name}</span>
              </span>
            </>
          ) : (
            <span className="px-2 py-1.5 font-semibold text-gray-900">
              {isSearching ? '검색 결과' : '자료실'}
            </span>
          )}
        </nav>

        {!isSearching &&
          (current ? (
            <div className="flex">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDialog({ type: 'rename', folder: current })}
              >
                <Pencil className="size-4" />
                이름 변경
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-gray-500 hover:bg-red-50 hover:text-red-500"
                onClick={() => setDialog({ type: 'deleteFolder', folder: current })}
              >
                <Trash2 className="size-4" />
                폴더 삭제
              </Button>
            </div>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setDialog({ type: 'create' })}>
              <FolderPlus className="size-4" />새 폴더
            </Button>
          ))}

        <div className="relative w-full sm:w-64">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="파일 검색"
            className="bg-white pl-9"
            placeholder="전체에서 검색..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* 머리글 — 파일을 선택하면 이동 버튼으로 바뀐다 */}
      {!isEmpty && (
        <div
          className={cn(
            ROW_GRID,
            'h-11 border-b border-gray-200 text-xs font-medium text-muted-foreground',
          )}
        >
          <Checkbox
            aria-label="파일 전체 선택"
            disabled={visible.files.length === 0}
            checked={isAllSelected ? true : selectedFiles.length > 0 ? 'indeterminate' : false}
            onCheckedChange={() =>
              setSelectedIds(
                isAllSelected ? new Set() : new Set(visible.files.map((file) => file.id)),
              )
            }
          />
          {selectedFiles.length > 0 ? (
            <div className="col-span-2 flex items-center justify-between md:col-span-5">
              <span className="text-gray-900">파일 {selectedFiles.length}개 선택</span>
              <Button size="sm" onClick={() => setDialog({ type: 'move', files: selectedFiles })}>
                <FolderInput className="size-4" />
                이동
              </Button>
            </div>
          ) : (
            <>
              <span>이름</span>
              <span className={WIDE_CELL}>설명</span>
              <span className={WIDE_CELL}>{isSearching ? '위치' : '날짜'}</span>
              <span className={cn(WIDE_CELL, 'text-right')}>크기</span>
            </>
          )}
        </div>
      )}

      {isEmpty ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          {isSearching
            ? '검색 결과가 없습니다.'
            : current
              ? '폴더가 비어 있습니다.'
              : '저장된 파일이 없습니다.'}
        </p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {visible.folders.map((folder) => (
            <FolderRow
              key={`folder-${folder.id}`}
              folder={folder}
              fileCount={countFiles(folder.id)}
              onOpen={() => openFolder(folder.id)}
              onRename={() => setDialog({ type: 'rename', folder })}
              onDelete={() => setDialog({ type: 'deleteFolder', folder })}
              canDrop={draggedIds.length > 0}
              onDropFiles={() => dropTo(folder.id)}
            />
          ))}
          {visible.files.map((file) => (
            <FileRow
              key={`file-${file.id}`}
              file={file}
              location={isSearching ? getFolderName(file.folder_id) : undefined}
              isSelected={selectedIds.has(file.id)}
              onToggle={() => toggleFile(file.id)}
              onOpen={() => setDialog({ type: 'detail', file })}
              onDownload={() => downloadMutation.mutate(file)}
              isDownloading={isDownloading(file)}
              isDragging={draggedIds.includes(file.id)}
              onDragStart={() => startDrag(file)}
              onDragEnd={() => setDraggedIds([])}
            />
          ))}
        </ul>
      )}

      {dialog?.type === 'create' && <FolderNameDialog onClose={closeDialog} />}
      {dialog?.type === 'rename' && (
        <FolderNameDialog folder={dialog.folder} onClose={closeDialog} />
      )}
      {dialog?.type === 'deleteFolder' && (
        <DeleteFolderDialog
          folder={dialog.folder}
          fileCount={countFiles(dialog.folder.id)}
          onDeleted={() => {
            if (current?.id === dialog.folder.id) openFolder(null);
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'detail' && (
        <FileDetailDialog
          file={dialog.file}
          folderName={getFolderName(dialog.file.folder_id)}
          isDownloading={isDownloading(dialog.file)}
          onDownload={() => downloadMutation.mutate(dialog.file)}
          onMove={() => setDialog({ type: 'move', files: [dialog.file] })}
          onDelete={() => setDialog({ type: 'deleteFile', file: dialog.file })}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'move' && (
        <MoveFilesDialog files={dialog.files} onMoved={clearSelection} onClose={closeDialog} />
      )}
      {dialog?.type === 'deleteFile' && (
        <ConfirmDialog
          open
          title="파일을 삭제하시겠습니까?"
          description={`${dialog.file.original_filename} 파일이 삭제되며 되돌릴 수 없습니다.`}
          confirmLabel="삭제"
          variant="destructive"
          isPending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(dialog.file.id, { onSuccess: closeDialog })}
          onCancel={closeDialog}
        />
      )}
    </div>
  );
};

export default FileExplorer;
