import { EllipsisVertical, Folder, FolderOpen, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { ROW_BUTTON, ROW_GRID, WIDE_CELL } from './rowStyles';

import type { SharedFolderDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import { cn } from '@/shared/lib/utils';

interface FolderRowProps {
  folder: SharedFolderDTO;
  fileCount: number;
  onOpen: () => void;
  onRename: () => void;
  onDelete: () => void;
  /** 파일을 끌고 있을 때만 놓을 수 있다 */
  canDrop: boolean;
  onDropFiles: () => void;
}

const FolderRow = ({
  folder,
  fileCount,
  onOpen,
  onRename,
  onDelete,
  canDrop,
  onDropFiles,
}: FolderRowProps) => {
  const [isOver, setIsOver] = useState(false);
  const isTarget = canDrop && isOver;
  const Icon = isTarget ? FolderOpen : Folder;

  return (
    <li
      className={cn(
        ROW_GRID,
        'relative h-11 transition-colors',
        isTarget ? 'bg-mega-light ring-1 ring-mega-secondary ring-inset' : 'hover:bg-gray-50',
      )}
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
      <span aria-hidden />
      <button type="button" onClick={onOpen} className={ROW_BUTTON}>
        <Icon aria-hidden className="size-4 shrink-0 fill-ice text-mega-secondary" />
        <span className="truncate font-semibold text-gray-900">{folder.name}</span>
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{fileCount}</span>
      </button>
      <span aria-hidden className={cn(WIDE_CELL, 'md:col-span-3')} />

      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="relative z-10 text-gray-400"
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

export default FolderRow;
