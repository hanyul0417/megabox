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
import { formatWeekRange, WEEKDAYS } from '@/shared/lib/weekday';

const MULTILINE_FIELDS = [
  { key: 'manager', label: '부금담당자', maxLength: 200 },
  { key: 'email', label: '이메일', maxLength: 500 },
  { key: 'phone', label: '연락처', maxLength: 200 },
] as const;

const SETTLEMENTS = [
  ['monthly', '월정산'],
  ['weekly', '주정산'],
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
    settlement: distributor?.settlement ?? 'monthly',
    settlement_day: distributor?.settlement_day ?? 0,
    bank: distributor?.bank ?? '',
    account_number: distributor?.account_number ?? '',
    manager: distributor?.manager ?? '',
    email: distributor?.email ?? '',
    phone: distributor?.phone ?? '',
  });
  const saveMutation = useSaveDistributorMutation();
  const canSave = form.name.trim() !== '' && !saveMutation.isPending;

  const setField = (
    key: Exclude<keyof SaveDistributorRequestDTO, 'settlement_day'>,
    value: string,
  ) => setForm((prev) => ({ ...prev, [key]: value }));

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
          <div className="space-y-1.5">
            <span id="distributor-settlement" className="text-sm font-medium">
              정산 방식
            </span>
            <div role="group" aria-labelledby="distributor-settlement" className="flex gap-2">
              {SETTLEMENTS.map(([value, label]) => (
                <Button
                  key={value}
                  type="button"
                  className="flex-1"
                  variant={form.settlement === value ? 'default' : 'outline'}
                  aria-pressed={form.settlement === value}
                  onClick={() => setForm((prev) => ({ ...prev, settlement: value }))}
                >
                  {label}
                </Button>
              ))}
            </div>
            {form.settlement === 'weekly' && (
              <div className="space-y-1.5 rounded-lg bg-gray-50 p-3">
                <p id="distributor-settlement-day" className="text-sm text-gray-700">
                  시작 요일{' '}
                  <strong className="ml-1 text-gray-900">
                    {formatWeekRange(form.settlement_day)} 정산
                  </strong>
                </p>
                <div
                  role="group"
                  aria-labelledby="distributor-settlement-day"
                  className="grid grid-cols-7 gap-1"
                >
                  {WEEKDAYS.map((label, day) => (
                    <Button
                      key={label}
                      type="button"
                      size="sm"
                      className="px-0"
                      variant={form.settlement_day === day ? 'default' : 'outline'}
                      aria-pressed={form.settlement_day === day}
                      onClick={() => setForm((prev) => ({ ...prev, settlement_day: day }))}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            <p className="text-xs text-gray-600">
              이 배급사의 영화에 적용됩니다. 다른 영화만 영화목록에서 따로 바꾸세요.
            </p>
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
