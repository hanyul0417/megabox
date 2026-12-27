import { formatDateTime } from '../model/contract';

import type { ContractDTO } from '../api/dto';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';

interface SignRecordDialogProps {
  contract: ContractDTO;
  onClose: () => void;
}

const SignRecordDialog = ({ contract, onClose }: SignRecordDialogProps) => (
  <Dialog open onOpenChange={(open) => !open && onClose()}>
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{contract.name}님 서명 기록</DialogTitle>
        <DialogDescription>
          PDF를 내려받을 때마다 문서 고유값으로 바뀐 곳이 없는지 확인합니다.
        </DialogDescription>
      </DialogHeader>
      <dl className="space-y-3 text-sm">
        {[
          ['처음 연 시각', contract.opened_at && formatDateTime(contract.opened_at)],
          ['서명 시각', contract.signed_at && formatDateTime(contract.signed_at)],
          ['접속 IP', contract.signed_ip],
          ['기기', contract.signed_agent],
          ['문서 고유값', contract.pdf_hash],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-gray-500">{label}</dt>
            <dd className="break-anywhere mt-0.5 text-gray-900">{value ?? '-'}</dd>
          </div>
        ))}
      </dl>
    </DialogContent>
  </Dialog>
);

export default SignRecordDialog;
