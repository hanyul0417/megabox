import { Download, FolderInput, Trash2 } from 'lucide-react';

import FileTypeIcon from './FileTypeIcon';

import type { SharedFileDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Spinner } from '@/shared/components/ui/spinner';
import { formatFileSize } from '@/shared/lib/file';

interface FileDetailDialogProps {
  file: SharedFileDTO;
  folderName: string;
  isDownloading: boolean;
  onDownload: () => void;
  onMove: () => void;
  onDelete: () => void;
  onClose: () => void;
}

const FileDetailDialog = ({
  file,
  folderName,
  isDownloading,
  onDownload,
  onMove,
  onDelete,
  onClose,
}: FileDetailDialogProps) => (
  <Dialog open onOpenChange={(open) => !open && onClose()}>
    <DialogContent className="max-w-sm">
      <DialogHeader className="flex-row items-start gap-3 pr-8 text-left">
        <FileTypeIcon filename={file.original_filename} className="size-10" />
        <div className="min-w-0 space-y-1">
          <DialogTitle className="break-anywhere text-base leading-snug">
            {file.original_filename}
          </DialogTitle>
          <DialogDescription className="break-anywhere text-xs tabular-nums">
            {folderName} · {file.created_at.slice(0, 10)} · {formatFileSize(file.file_size)}
          </DialogDescription>
        </div>
      </DialogHeader>

      {file.description && (
        <p className="break-anywhere max-h-60 overflow-y-auto rounded-xl bg-gray-50 p-3 text-sm leading-relaxed whitespace-pre-wrap text-gray-700">
          {file.description}
        </p>
      )}

      <div className="flex gap-1.5">
        <Button className="flex-1" onClick={onDownload} disabled={isDownloading}>
          {isDownloading ? <Spinner className="size-4" /> : <Download className="size-4" />}
          다운로드
        </Button>
        <Button variant="outline" onClick={onMove}>
          <FolderInput className="size-4" />
          이동
        </Button>
        <Button
          variant="outline"
          className="text-red-500 hover:bg-red-50 hover:text-red-600"
          onClick={onDelete}
        >
          <Trash2 className="size-4" />
          삭제
        </Button>
      </div>
    </DialogContent>
  </Dialog>
);

export default FileDetailDialog;
