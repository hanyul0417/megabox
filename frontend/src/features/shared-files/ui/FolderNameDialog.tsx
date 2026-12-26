import { useState } from 'react';

import { useSaveSharedFolderMutation } from '../api/queries';

import type { SharedFolderDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Spinner } from '@/shared/components/ui/spinner';

const MAX_NAME = 50;

interface FolderNameDialogProps {
  /** 있으면 이름 변경, 없으면 새 폴더 */
  folder?: SharedFolderDTO;
  onSaved?: (folder: SharedFolderDTO) => void;
  onClose: () => void;
}

/** 열 때마다 새로 마운트해서 사용한다: {open && <FolderNameDialog … />} */
const FolderNameDialog = ({ folder, onSaved, onClose }: FolderNameDialogProps) => {
  const [name, setName] = useState(folder?.name ?? '');
  const saveMutation = useSaveSharedFolderMutation();
  const trimmed = name.trim();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!trimmed || saveMutation.isPending) return;
    saveMutation.mutate(
      { id: folder?.id, name: trimmed },
      {
        onSuccess: (saved) => {
          onSaved?.(saved);
          onClose();
        },
      },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{folder ? '폴더 이름 변경' : '새 폴더'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            aria-label="폴더 이름"
            placeholder="폴더 이름을 입력하세요"
            maxLength={MAX_NAME}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!trimmed || saveMutation.isPending}>
              {saveMutation.isPending ? <Spinner className="size-4" /> : folder ? '변경' : '만들기'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default FolderNameDialog;
