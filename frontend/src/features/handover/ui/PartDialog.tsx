import { Trash2 } from 'lucide-react';
import { useState } from 'react';

import { useCreatePartMutation, useDeletePartMutation } from '../api/queries';

import type { HandoverPartDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Spinner } from '@/shared/components/ui/spinner';

const MAX_NAME = 20;

interface PartDialogProps {
  parts: HandoverPartDTO[];
  onClose: () => void;
}

/** 파트 추가·삭제. 기본 파트(id 가 null)는 삭제할 수 없다 */
const PartDialog = ({ parts, onClose }: PartDialogProps) => {
  const [name, setName] = useState('');
  const [deleting, setDeleting] = useState<{ id: number; name: string } | null>(null);
  const createMutation = useCreatePartMutation();
  const deleteMutation = useDeletePartMutation();
  const trimmed = name.trim();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed || createMutation.isPending) return;
    createMutation.mutate(trimmed, { onSuccess: () => setName('') });
  };

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-sm" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>파트 관리</DialogTitle>
          </DialogHeader>
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
            {parts.map(({ id, name: partName }) => (
              <li
                key={partName}
                className="flex min-h-11 items-center justify-between py-1 pr-1.5 pl-4 text-sm text-gray-900"
              >
                <span className="break-anywhere min-w-0">{partName}</span>
                {id === null ? (
                  <span className="shrink-0 pr-2.5 text-xs text-muted-foreground">기본</span>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setDeleting({ id, name: partName })}
                    className="text-gray-400 hover:bg-red-50 hover:text-red-500"
                    aria-label={`${partName} 파트 삭제`}
                    title="삭제"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              aria-label="새 파트 이름"
              placeholder="새 파트 이름"
              maxLength={MAX_NAME}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Button type="submit" disabled={!trimmed || createMutation.isPending}>
              {createMutation.isPending ? <Spinner className="size-4" /> : '추가'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={deleting !== null}
        title={`'${deleting?.name ?? ''}' 파트를 삭제하시겠습니까?`}
        description="이 파트로 이미 등록한 글은 그대로 남습니다."
        confirmLabel="삭제"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() =>
          deleting && deleteMutation.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }
        onCancel={() => setDeleting(null)}
      />
    </>
  );
};

export default PartDialog;
