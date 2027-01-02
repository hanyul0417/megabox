import { useState } from 'react';

import type { Approval } from '../model/approval';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Textarea } from '@/shared/components/ui/textarea';

const MAX_LENGTH = 300;

interface RejectDialogProps {
  approval: Approval;
  isPending: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

const RejectDialog = ({ approval, isPending, onConfirm, onClose }: RejectDialogProps) => {
  const [reason, setReason] = useState('');
  const isSignup = approval.kind === 'signup';

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {approval.name}님의 {approval.label} 신청을 반려할까요?
          </DialogTitle>
          <DialogDescription>
            {isSignup
              ? '사유는 비워 둘 수 있으며 변경 이력에만 남습니다.'
              : '입력한 사유는 신청한 직원에게 보입니다.'}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          autoFocus
          aria-label="반려 사유"
          placeholder={isSignup ? '반려 사유 (선택)' : '반려 사유'}
          rows={3}
          maxLength={MAX_LENGTH}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            취소
          </Button>
          <Button
            variant="destructive"
            disabled={isPending || (!isSignup && !reason.trim())}
            onClick={() => onConfirm(reason.trim())}
          >
            반려
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default RejectDialog;
