import { useState } from 'react';

import { useUpdateReceiptMutation } from '../api/queries';
import { calculateBoxLine } from '../model/boxLine';

import BoxLineList from './BoxLineList';

import type { ReceiptDTO } from '../api/dto';
import type { BoxLine } from '../model/boxLine';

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

interface ReceiptDialogProps {
  receipt: ReceiptDTO;
  onSaved: (date: string) => void;
  onClose: () => void;
}

/** 입고 내역 수정. 열 때마다 새로 마운트해서 사용한다 */
const ReceiptDialog = ({ receipt, onSaved, onClose }: ReceiptDialogProps) => {
  const [date, setDate] = useState(receipt.received_date);
  const [line, setLine] = useState<BoxLine>({
    key: receipt.id,
    name: receipt.item_name,
    unit: receipt.unit,
    quantity: String(receipt.quantity),
    packSize: String(receipt.pack_size),
    price: String(receipt.unit_price),
  });
  const updateMutation = useUpdateReceiptMutation();
  const { quantity, packSize, price } = calculateBoxLine(line);
  const canSave =
    date !== '' && quantity > 0 && packSize > 0 && price !== null && !updateMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave || price === null) return;
    updateMutation.mutate(
      {
        id: receipt.id,
        data: { received_date: date, quantity, pack_size: packSize, unit_price: price },
      },
      {
        onSuccess: () => {
          onSaved(date);
          onClose();
        },
      },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>입고 수정</DialogTitle>
          <DialogDescription>
            {receipt.order_line_id === null
              ? '고친 수량은 재고에 바로 반영됩니다.'
              : '발주한 수량보다 줄이면 모자란 만큼 다시 입고 확인에 나타납니다.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="receipt-date">입고일</Label>
            <Input
              id="receipt-date"
              type="date"
              className="sm:w-44"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <BoxLineList
            lines={[line]}
            onChange={(_, edit) => setLine((prev) => ({ ...prev, ...edit }))}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {updateMutation.isPending ? <Spinner className="size-4" /> : '수정'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ReceiptDialog;
