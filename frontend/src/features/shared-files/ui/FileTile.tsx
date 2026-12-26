import { Download } from 'lucide-react';

import FileTypeIcon from './FileTypeIcon';

import type { SharedFileDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
import { Spinner } from '@/shared/components/ui/spinner';
import { formatFileSize } from '@/shared/lib/file';
import { cn } from '@/shared/lib/utils';

interface FileTileProps {
  file: SharedFileDTO;
  /** 검색 결과에서만 표시하는 위치 */
  location?: string;
  isSelected: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onDownload: () => void;
  isDownloading: boolean;
  isDragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
}

const FileTile = ({
  file,
  location,
  isSelected,
  onToggle,
  onOpen,
  onDownload,
  isDownloading,
  isDragging,
  onDragStart,
  onDragEnd,
}: FileTileProps) => (
  <li
    draggable
    onDragStart={(e) => {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', file.original_filename);
      onDragStart();
    }}
    onDragEnd={onDragEnd}
    className={cn('relative', isDragging && 'opacity-40')}
  >
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'flex h-full w-full flex-col items-center gap-1 rounded-xl border px-3 pt-5 pb-4 text-center transition-colors',
        'focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none',
        isSelected ? 'border-ice bg-mega-light' : 'border-transparent hover:bg-mega-soft',
      )}
    >
      <span className="flex size-14 items-center justify-center">
        <FileTypeIcon filename={file.original_filename} className="size-12" />
      </span>
      <span className="break-anywhere line-clamp-2 text-sm font-medium text-gray-900">
        {file.original_filename}
      </span>
      {file.description && (
        <span className="break-anywhere line-clamp-1 text-xs text-gray-600">
          {file.description}
        </span>
      )}
      <span className="text-xs text-muted-foreground tabular-nums">
        {location ?? `${file.created_at.slice(0, 10)} · ${formatFileSize(file.file_size)}`}
      </span>
    </button>

    <Checkbox
      className="absolute top-3 left-3 bg-white"
      aria-label={`${file.original_filename} 선택`}
      checked={isSelected}
      onCheckedChange={onToggle}
    />
    <Button
      variant="ghost"
      size="icon-sm"
      className="absolute top-1 right-1 text-gray-400"
      onClick={onDownload}
      disabled={isDownloading}
      aria-label={`${file.original_filename} 다운로드`}
      title="다운로드"
    >
      {isDownloading ? <Spinner className="size-4" /> : <Download className="size-4" />}
    </Button>
  </li>
);

export default FileTile;
