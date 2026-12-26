import { EllipsisVertical, Folder, FolderOpen, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';

import type { SharedFolderDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { cn } from '@/shared/lib/utils';

interface FolderTileProps {
  folder: SharedFolderDTO;
  fileCount: number;
  onOpen: () => void;
  onRename: () => void;
  onDelete: () => void;
  /** 파일을 끌고 있을 때만 놓을 수 있다 */
  canDrop: boolean;
  onDropFiles: () => void;
}

const FolderTile = ({
  folder,
  fileCount,
  onOpen,
  onRename,
  onDelete,
  canDrop,
  onDropFiles,
}: FolderTileProps) => {
  const [isOver, setIsOver] = useState(false);
  const isTarget = canDrop && isOver;
  const Icon = isTarget ? FolderOpen : Folder;

  return (
    <li
      className="relative"
      onDragOver={(e) => {
        if (!canDrop) return;
        e.preventDefault();
        setIsOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsOver(false);
      }}
      onDrop={(e) => {
        if (!canDrop) return;
        e.preventDefault();
        setIsOver(false);
        onDropFiles();
      }}
    >
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          'flex h-full w-full flex-col items-center gap-1 rounded-xl border border-transparent px-3 pt-5 pb-4 text-center transition-colors',
          'focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
          isTarget ? 'border-mega-secondary bg-mega-light' : 'hover:bg-mega-soft',
        )}
      >
        <Icon aria-hidden strokeWidth={1.25} className="size-14 fill-ice text-mega-secondary" />
        <span className="break-anywhere line-clamp-2 text-sm font-semibold text-gray-900">
          {folder.name}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">파일 {fileCount}개</span>
      </button>

      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute top-1 right-1 text-gray-400"
            aria-label={`${folder.name} 폴더 메뉴`}
          >
            <EllipsisVertical className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onRename}>
            <Pencil className="size-4" />
            이름 변경
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2 className="size-4" />
            폴더 삭제
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
};

export default FolderTile;
