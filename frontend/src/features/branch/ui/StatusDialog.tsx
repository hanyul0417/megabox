import { useState } from 'react';

import { useChangeStatusMutation } from '../api/queries';
import { hasDueDate, needsReason, STATUS } from '../model/request';

import type { DevRequestDTO, RequestStatus } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { Spinner } from '@/shared/components/ui/spinner';
import { Textarea } from '@/shared/components/ui/textarea';

interface StatusDialogProps {
  request: DevRequestDTO;
  onClose: () => void;
}

const StatusDialog = ({ request, onClose }: StatusDialogProps) => {
  const [status, setStatus] = useState<RequestStatus>(request.status);
  const [reason, setReason] = useState(request.status_reason);
  const [dueDate, setDueDate] = useState(request.due_date ?? '');
  const { mutate, isPending } = useChangeStatusMutation();
  const canSave = !isPending && (!needsReason(status) || !!reason.trim());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    mutate(
      {
        id: request.id,
        data: {
          status,
          reason: needsReason(status) ? reason.trim() : '',
          due_date: hasDueDate(status) ? dueDate || null : null,
        },
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>상태 변경</DialogTitle>
          <DialogDescription>
            바꾼 내용은 댓글에 남고 의뢰한 지점에 알림이 갑니다.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="request-status">상태</Label>
            <Select value={status} onValueChange={(value) => setStatus(value as RequestStatus)}>
              <SelectTrigger id="request-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(STATUS).map(([value, { label }]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {hasDueDate(status) && (
            <div className="space-y-1.5">
              <Label htmlFor="request-due">완료 예정일 (선택)</Label>
              <Input
                id="request-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          )}
          {needsReason(status) && (
            <div className="space-y-1.5">
              <Label htmlFor="request-reason">사유</Label>
              <Textarea
                id="request-reason"
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {isPending ? <Spinner className="size-4" /> : '변경'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default StatusDialog;
