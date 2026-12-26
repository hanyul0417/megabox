import { useId, useState } from 'react';

import { useDeleteSharedFolderMutation } from '../api/queries';

import type { SharedFolderDTO } from '../api/dto';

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
import { cn } from '@/shared/lib/utils';

interface DeleteFolderDialogProps {
  folder: SharedFolderDTO;
  fileCount: number;
  onDeleted: () => void;
  onClose: () => void;
}

/** 폴더 삭제 — 안에 파일이 있으면 어떻게 할지 고르게 한다. 열 때마다 새로 마운트해서 사용한다 */
const DeleteFolderDialog = ({ folder, fileCount, onDeleted, onClose }: DeleteFolderDialogProps) => {
  const name = useId();
  const [deleteFiles, setDeleteFiles] = useState(false);
  const deleteMutation = useDeleteSharedFolderMutation();
  const hasFiles = fileCount > 0;

  const options = [
    {
      value: false,
      label: '파일은 미분류로 이동',
      description: '폴더만 없어지고 파일은 첫 화면에 남습니다.',
    },
    {
      value: true,
      label: '파일도 함께 삭제',
      description: `파일 ${fileCount}개가 영구 삭제되며 되돌릴 수 없습니다.`,
    },
  ];

  const handleDelete = () =>
    deleteMutation.mutate(
      { id: folder.id, deleteFiles: hasFiles && deleteFiles, expectedFiles: fileCount },
      {
        onSuccess: () => {
          onDeleted();
          onClose();
        },
      },
    );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="max-w-sm">
        <DialogHeader>
          <DialogTitle>폴더를 삭제하시겠습니까?</DialogTitle>
          <DialogDescription className="break-anywhere">
            {hasFiles
              ? `'${folder.name}' 폴더에 파일 ${fileCount}개가 있습니다. 파일을 어떻게 할까요?`
              : `'${folder.name}' 폴더는 비어 있습니다.`}
          </DialogDescription>
        </DialogHeader>

        {hasFiles && (
          <div role="radiogroup" aria-label="안에 있는 파일 처리" className="space-y-2">
            {options.map((option) => {
              const isSelected = option.value === deleteFiles;
              return (
                <label
                  key={option.label}
                  className={cn(
                    'relative flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                    'has-focus-visible:ring-[3px] has-focus-visible:ring-ring/40',
                    !isSelected && 'border-gray-200 hover:bg-gray-50',
                    isSelected &&
                      (option.value
                        ? 'border-danger bg-danger-bg'
                        : 'border-mega-secondary bg-mega-soft'),
                  )}
                >
                  <input
                    type="radio"
                    name={name}
                    className={cn('mt-0.5 size-4', option.value ? 'accent-danger' : 'accent-mega')}
                    checked={isSelected}
                    onChange={() => setDeleteFiles(option.value)}
                    disabled={deleteMutation.isPending}
                  />
                  <span>
                    <span className="block text-sm font-semibold text-gray-900">
                      {option.label}
                    </span>
                    <span className="mt-0.5 block text-xs text-gray-600">{option.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={deleteMutation.isPending}>
            취소
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={deleteMutation.isPending}>
            {deleteMutation.isPending ? (
              <Spinner className="size-4" />
            ) : hasFiles && deleteFiles ? (
              `파일 ${fileCount}개와 함께 삭제`
            ) : (
              '폴더 삭제'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DeleteFolderDialog;
