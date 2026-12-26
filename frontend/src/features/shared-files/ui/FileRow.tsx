import { Download } from 'lucide-react';

import FileTypeIcon from './FileTypeIcon';
import { ROW_BUTTON, ROW_GRID, WIDE_CELL } from './rowStyles';

import type { SharedFileDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
import { Spinner } from '@/shared/components/ui/spinner';
import { formatFileSize } from '@/shared/lib/file';
import { cn } from '@/shared/lib/utils';

interface FileRowProps {
  file: SharedFileDTO;
  /** 검색 결과에서만 날짜 대신 표시하는 위치 */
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

const FileRow = ({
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
}: FileRowProps) => (
  <li
    draggable
    onDragStart={(e) => {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', file.original_filename);
      onDragStart();
    }}
    onDragEnd={onDragEnd}
    className={cn(
      ROW_GRID,
      'relative h-11 text-xs text-muted-foreground transition-colors',
      isSelected ? 'bg-mega-light' : 'hover:bg-gray-50',
      isDragging && 'opacity-40',
    )}
  >
    <Checkbox
      className="relative z-10 bg-white"
      aria-label={`${file.original_filename} 선택`}
      checked={isSelected}
      onCheckedChange={onToggle}
    />
    <button type="button" onClick={onOpen} title={file.original_filename} className={ROW_BUTTON}>
      <FileTypeIcon filename={file.original_filename} className="size-4" />
      <span className="truncate text-gray-900">{file.original_filename}</span>
    </button>
    <span className={WIDE_CELL}>{file.description}</span>
    <span className={cn(WIDE_CELL, 'tabular-nums')}>
      {location ?? file.created_at.slice(0, 10)}
    </span>
    <span className={cn(WIDE_CELL, 'text-right tabular-nums')}>
      {formatFileSize(file.file_size)}
    </span>
    <Button
      variant="ghost"
      size="icon-sm"
      className="relative z-10 text-gray-400"
      onClick={onDownload}
      disabled={isDownloading}
      aria-label={`${file.original_filename} 다운로드`}
      title="다운로드"
    >
      {isDownloading ? <Spinner className="size-4" /> : <Download className="size-4" />}
    </Button>
  </li>
);

export default FileRow;
