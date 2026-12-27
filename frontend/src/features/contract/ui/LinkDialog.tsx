import { Copy } from 'lucide-react';
import { toast } from 'sonner';

import { formatDateTime, getDocumentName } from '../model/contract';

import type { ContractLinkDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { cn } from '@/shared/lib/utils';

const copy = async (label: string, text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label}를 복사했습니다.`);
  } catch {
    toast.error('복사하지 못했습니다. 직접 선택해서 복사해 주세요.');
  }
};

interface CopyRowProps {
  label: string;
  value: string;
  valueClassName?: string;
}

const CopyRow = ({ label, value, valueClassName }: CopyRowProps) => (
  <div className="flex items-center gap-3 px-4 py-3">
    <div className="min-w-0 flex-1">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={cn('break-anywhere mt-0.5 text-sm text-gray-900 select-all', valueClassName)}>
        {value}
      </p>
    </div>
    <Button variant="outline" size="sm" onClick={() => void copy(label, value)}>
      <Copy className="size-4" />
      복사
    </Button>
  </div>
);

interface LinkDialogProps {
  link: ContractLinkDTO;
  onClose: () => void;
}

/** 만든 직후 한 번만 보여주는 링크와 비밀번호 */
const LinkDialog = ({ link, onClose }: LinkDialogProps) => (
  <Dialog open onOpenChange={(open) => !open && onClose()}>
    <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
      <DialogHeader>
        <DialogTitle>
          {link.name}님 {getDocumentName(link.kind)}
        </DialogTitle>
        <DialogDescription>
          링크와 비밀번호는 따로 보내 주세요. {formatDateTime(link.expires_at)}까지 쓸 수 있습니다.
        </DialogDescription>
      </DialogHeader>
      <div className="divide-y divide-gray-100 rounded-xl border border-gray-200">
        <CopyRow label="링크" value={`${window.location.origin}/contract/${link.token}`} />
        <CopyRow
          label="비밀번호"
          value={link.password}
          valueClassName="text-2xl font-bold tracking-widest tabular-nums"
        />
      </div>
      <p className="text-sm text-gray-600">
        이 창을 닫으면 다시 볼 수 없습니다. 잊어버렸다면 목록에서 링크를 다시 만들어 주세요.
      </p>
      <DialogFooter>
        <Button onClick={onClose}>닫기</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

export default LinkDialog;
