import { FolderPlus, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { useDeleteSharedFolderMutation } from '../api/queries';

import FolderNameDialog from './FolderNameDialog';

import type { SharedFileDTO, SharedFolderDTO } from '../api/dto';
import type { FolderView } from '../model/filterFiles';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import { cn } from '@/shared/lib/utils';

interface FolderBarProps {
  folders: SharedFolderDTO[];
  files: SharedFileDTO[];
  view: FolderView;
  onViewChange: (view: FolderView) => void;
  /** 검색 중에는 전체에서 찾으므로 폴더 선택 표시를 끈다 */
  isSearching: boolean;
}

/** 폴더 필터 + 폴더 만들기·이름 변경·삭제 */
const FolderBar = ({ folders, files, view, onViewChange, isSearching }: FolderBarProps) => {
  const [dialog, setDialog] = useState<'create' | 'rename' | 'delete' | null>(null);
  const deleteMutation = useDeleteSharedFolderMutation();
  const current = folders.find((folder) => folder.id === view);

  const options: { view: FolderView; label: string; count: number }[] = [
    { view: 'all', label: '전체', count: files.length },
    ...[...folders, { id: null, name: '미분류' }].map(({ id, name }) => ({
      view: id,
      label: name,
      count: files.filter((file) => file.folder_id === id).length,
    })),
  ];

  const handleDelete = () => {
    if (!current) return;
    deleteMutation.mutate(current.id, {
      onSuccess: () => {
        onViewChange('all');
        setDialog(null);
      },
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {options.map((option) => {
        const isActive = !isSearching && option.view === view;
        return (
          <button
            key={String(option.view)}
            type="button"
            aria-pressed={isActive}
            onClick={() => onViewChange(option.view)}
            className={cn(
              'max-w-full truncate rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
              isActive
                ? 'border-mega-secondary bg-mega-secondary text-white'
                : 'border-border bg-white text-muted-foreground hover:bg-gray-50',
            )}
          >
            {option.label} <span className="tabular-nums opacity-70">{option.count}</span>
          </button>
        );
      })}

      <Button variant="ghost" size="sm" onClick={() => setDialog('create')}>
        <FolderPlus className="size-4" />새 폴더
      </Button>

      {current && !isSearching && (
        <div className="ml-auto flex">
          <Button variant="ghost" size="sm" onClick={() => setDialog('rename')}>
            <Pencil className="size-3.5" />
            이름 변경
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDialog('delete')}
            className="text-gray-500 hover:bg-red-50 hover:text-red-500"
          >
            <Trash2 className="size-3.5" />
            폴더 삭제
          </Button>
        </div>
      )}

      {dialog === 'create' && (
        <FolderNameDialog
          onSaved={(folder) => onViewChange(folder.id)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'rename' && current && (
        <FolderNameDialog folder={current} onClose={() => setDialog(null)} />
      )}
      <ConfirmDialog
        open={dialog === 'delete' && !!current}
        title="폴더를 삭제하시겠습니까?"
        description={`${current?.name ?? ''} 폴더만 삭제되고, 안에 있는 파일은 미분류로 옮겨집니다.`}
        confirmLabel="삭제"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
        onCancel={() => setDialog(null)}
      />
    </div>
  );
};

export default FolderBar;
