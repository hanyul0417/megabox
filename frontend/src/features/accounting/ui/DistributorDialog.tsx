import { useState } from 'react';

import { useSaveDistributorMutation } from '../api/queries';

import type { DistributorDTO, SaveDistributorRequestDTO } from '../api/dto';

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
import { Spinner } from '@/shared/components/ui/spinner';
import { Textarea } from '@/shared/components/ui/textarea';

const MULTILINE_FIELDS = [
  { key: 'manager', label: '부금담당자', maxLength: 200 },
  { key: 'email', label: '이메일', maxLength: 500 },
  { key: 'phone', label: '연락처', maxLength: 200 },
] as const;

interface DistributorDialogProps {
  /** 있으면 수정 */
  distributor?: DistributorDTO;
  onClose: () => void;
}

/** 열 때마다 새로 마운트해서 사용한다 */
const DistributorDialog = ({ distributor, onClose }: DistributorDialogProps) => {
  const [form, setForm] = useState<SaveDistributorRequestDTO>({
    name: distributor?.name ?? '',
    bank: distributor?.bank ?? '',
    account_number: distributor?.account_number ?? '',
    manager: distributor?.manager ?? '',
    email: distributor?.email ?? '',
    phone: distributor?.phone ?? '',
  });
  const saveMutation = useSaveDistributorMutation();
  const canSave = form.name.trim() !== '' && !saveMutation.isPending;

  const setField = (key: keyof SaveDistributorRequestDTO, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSave) saveMutation.mutate({ id: distributor?.id, data: form }, { onSuccess: onClose });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{distributor ? '배급사 수정' : '배급사 추가'}</DialogTitle>
          <DialogDescription>
            담당자, 이메일, 연락처가 여러 개면 줄을 바꿔 입력하세요.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="distributor-name">업체명</Label>
            <Input
              id="distributor-name"
              maxLength={100}
              value={form.name}
              onChange={(e) => setField('name', e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
            <div className="space-y-1.5">
              <Label htmlFor="distributor-bank">은행</Label>
              <Input
                id="distributor-bank"
                placeholder="예: 국민은행"
                maxLength={90}
                value={form.bank}
                onChange={(e) => setField('bank', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="distributor-account-number">계좌번호</Label>
              <Input
                id="distributor-account-number"
                placeholder="예: 123-456-7890111"
                maxLength={90}
                value={form.account_number}
                onChange={(e) => setField('account_number', e.target.value)}
              />
            </div>
          </div>
          {MULTILINE_FIELDS.map(({ key, label, maxLength }) => (
            <div key={key} className="space-y-1.5">
              <Label htmlFor={`distributor-${key}`}>{label}</Label>
              <Textarea
                id={`distributor-${key}`}
                className="min-h-10"
                rows={1}
                maxLength={maxLength}
                value={form[key]}
                onChange={(e) => setField(key, e.target.value)}
              />
            </div>
          ))}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {saveMutation.isPending ? (
                <Spinner className="size-4" />
              ) : distributor ? (
                '수정'
              ) : (
                '추가'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default DistributorDialog;
