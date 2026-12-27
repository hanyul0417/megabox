import { format } from 'date-fns';
import { useState } from 'react';

import { useSaveLostReportMutation } from '../api/queries';
import { formatPhone } from '../model/format';

import Field from './Field';

import type { LostReportDTO, SaveLostReportRequestDTO } from '../api/dto';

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
import { Spinner } from '@/shared/components/ui/spinner';
import { Textarea } from '@/shared/components/ui/textarea';

interface ReportFormDialogProps {
  /** 있으면 수정 */
  report?: LostReportDTO;
  onClose: () => void;
}

/** 고객이 잃어버린 물건 접수·수정 */
const ReportFormDialog = ({ report, onClose }: ReportFormDialogProps) => {
  const today = format(new Date(), 'yyyy-MM-dd');
  const [form, setForm] = useState<SaveLostReportRequestDTO>({
    lost_date: report?.lost_date ?? today,
    customer_name: report?.customer_name ?? '',
    phone: report?.phone ?? '',
    place: report?.place ?? '',
    item: report?.item ?? '',
    detail: report?.detail ?? '',
  });
  const saveMutation = useSaveLostReportMutation();
  const canSave =
    !!form.lost_date &&
    !!form.customer_name.trim() &&
    !!form.phone.trim() &&
    !!form.item.trim() &&
    !saveMutation.isPending;

  const set = (key: keyof SaveLostReportRequestDTO, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSave) saveMutation.mutate({ id: report?.id, data: form }, { onSuccess: onClose });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{report ? '분실 접수 수정' : '분실 접수'}</DialogTitle>
          <DialogDescription>
            물건을 찾으면 연락할 수 있게 고객 정보를 적어 주세요.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="report-name" label="고객명">
              <Input
                id="report-name"
                autoComplete="off"
                maxLength={50}
                value={form.customer_name}
                onChange={(e) => set('customer_name', e.target.value)}
              />
            </Field>
            <Field id="report-phone" label="연락처">
              <Input
                id="report-phone"
                type="tel"
                autoComplete="off"
                maxLength={30}
                value={form.phone}
                onChange={(e) => set('phone', formatPhone(e.target.value))}
              />
            </Field>
            <Field id="report-date" label="분실 날짜">
              <Input
                id="report-date"
                type="date"
                max={today}
                value={form.lost_date}
                onChange={(e) => set('lost_date', e.target.value)}
              />
            </Field>
            <Field id="report-place" label="분실 장소" optional>
              <Input
                id="report-place"
                placeholder="예: 3관 C열 7번"
                maxLength={100}
                value={form.place}
                onChange={(e) => set('place', e.target.value)}
              />
            </Field>
          </div>
          <Field id="report-item" label="분실물">
            <Input
              id="report-item"
              placeholder="예: 지갑"
              maxLength={100}
              value={form.item}
              onChange={(e) => set('item', e.target.value)}
            />
          </Field>
          <Field id="report-detail" label="상세 설명" optional>
            <Textarea
              id="report-detail"
              className="min-h-28"
              placeholder="색상, 브랜드, 안에 든 물건, 관람한 영화와 시간 등"
              maxLength={1000}
              value={form.detail}
              onChange={(e) => set('detail', e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {saveMutation.isPending ? <Spinner className="size-4" /> : report ? '수정' : '접수'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ReportFormDialog;
