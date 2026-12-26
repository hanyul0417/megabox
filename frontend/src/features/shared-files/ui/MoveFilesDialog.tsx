import { useState } from 'react';

import { useMoveSharedFilesMutation } from '../api/queries';

import FolderSelect from './FolderSelect';

import type { SharedFileDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Spinner } from '@/shared/components/ui/spinner';

interface MoveFilesDialogProps {
  files: SharedFileDTO[];
  onMoved: () => void;
  onClose: () => void;
}

/** 열 때마다 새로 마운트해서 사용한다 */
const MoveFilesDialog = ({ files, onMoved, onClose }: MoveFilesDialogProps) => {
  const [folderId, setFolderId] = useState<number | null>(files[0]?.folder_id ?? null);
  const moveMutation = useMoveSharedFilesMutation();
  const isSameFolder = files.every((file) => file.folder_id === folderId);

  const handleMove = () =>
    moveMutation.mutate(
      { file_ids: files.map((file) => file.id), folder_id: folderId },
      {
        onSuccess: () => {
          onMoved();
          onClose();
        },
      },
    );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>파일 이동</DialogTitle>
          <DialogDescription className="break-anywhere">
            {files.length === 1 ? files[0].original_filename : `선택한 파일 ${files.length}개`}
          </DialogDescription>
        </DialogHeader>
        <FolderSelect value={folderId} onChange={setFolderId} disabled={moveMutation.isPending} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            취소
          </Button>
          <Button onClick={handleMove} disabled={isSameFolder || moveMutation.isPending}>
            {moveMutation.isPending ? <Spinner className="size-4" /> : '이동'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default MoveFilesDialog;
