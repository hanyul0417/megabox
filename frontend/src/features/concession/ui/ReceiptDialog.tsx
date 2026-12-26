import { Plus, X } from 'lucide-react';
import { useState } from 'react';

import {
  useCreateReceiptsMutation,
  useStockItemsQuery,
  useUpdateReceiptMutation,
} from '../api/queries';
import { formatNumber, parseNumberText, PRICE_DECIMALS, QUANTITY_DECIMALS } from '../model/number';

import ItemSelect from './ItemSelect';
import NumberInput from './NumberInput';

import type { ReceiptDTO } from '../api/dto';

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

interface Line {
  key: number;
  itemId: number | null;
  quantity: string;
  price: string;
}

interface ReceiptDialogProps {
  /** 있으면 한 건 수정, 없으면 여러 품목 등록 */
  receipt?: ReceiptDTO;
  defaultDate: string;
  onSaved: (date: string) => void;
  onClose: () => void;
}

const amountOf = (line: Line) =>
  Math.round((parseNumberText(line.quantity) ?? 0) * (parseNumberText(line.price) ?? 0));

/** 열 때마다 새로 마운트해서 사용한다 */
const ReceiptDialog = ({ receipt, defaultDate, onSaved, onClose }: ReceiptDialogProps) => {
  const [date, setDate] = useState(receipt?.received_date ?? defaultDate);
  const [lines, setLines] = useState<Line[]>([
    receipt
      ? {
          key: 0,
          itemId: receipt.item_id,
          quantity: String(receipt.quantity),
          price: String(receipt.unit_price),
        }
      : { key: 0, itemId: null, quantity: '', price: '' },
  ]);
  const { data: items = [], isSuccess } = useStockItemsQuery();
  const createMutation = useCreateReceiptsMutation();
  const updateMutation = useUpdateReceiptMutation();
  const isPending = createMutation.isPending || updateMutation.isPending;

  // 아무것도 넣지 않은 줄은 저장할 때 무시한다
  const filled = lines.filter((line) => line.itemId !== null || line.quantity || line.price);
  const canSave =
    date !== '' &&
    filled.length > 0 &&
    filled.every(
      (line) =>
        line.itemId !== null &&
        (parseNumberText(line.quantity) ?? 0) > 0 &&
        parseNumberText(line.price) !== null,
    ) &&
    !isPending;

  const updateLine = (key: number, patch: Partial<Line>) =>
    setLines((prev) => prev.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  const addLine = () =>
    setLines((prev) => [
      ...prev,
      { key: (prev.at(-1)?.key ?? 0) + 1, itemId: null, quantity: '', price: '' },
    ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    const values = filled.map((line) => ({
      item_id: line.itemId!,
      quantity: Number(line.quantity),
      unit_price: Number(line.price),
    }));
    const options = {
      onSuccess: () => {
        onSaved(date);
        onClose();
      },
    };
    if (receipt) {
      const { quantity, unit_price } = values[0];
      updateMutation.mutate(
        { id: receipt.id, data: { received_date: date, quantity, unit_price } },
        options,
      );
    } else {
      createMutation.mutate({ received_date: date, lines: values }, options);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{receipt ? '입고 수정' : '입고 등록'}</DialogTitle>
          <DialogDescription>
            {receipt
              ? `${receipt.item_name} (${receipt.unit})`
              : '같은 날 들어온 품목을 한 번에 등록할 수 있습니다. 단가는 최근 입고단가가 먼저 채워집니다.'}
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

          {isSuccess && items.length === 0 && (
            <p className="rounded-xl bg-warning-bg p-3 text-sm text-gray-800">
              재고 품목이 없습니다. 재고 메뉴에서 품목을 먼저 추가해 주세요.
            </p>
          )}

          <ul className="space-y-3">
            {lines.map((line) => (
              <li
                key={line.key}
                className="grid grid-cols-[1fr_1fr_36px] items-center gap-2 border-b border-gray-100 pb-3 sm:grid-cols-[minmax(0,1fr)_96px_112px_104px_36px] sm:border-0 sm:pb-0"
              >
                {!receipt && (
                  <ItemSelect
                    className="col-span-2 sm:col-span-1"
                    items={items}
                    value={line.itemId}
                    onChange={(item) =>
                      updateLine(line.key, {
                        itemId: item.id,
                        price: item.last_price === null ? '' : String(item.last_price),
                      })
                    }
                  />
                )}
                {!receipt && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-gray-400 sm:order-last"
                    aria-label="줄 삭제"
                    disabled={lines.length === 1}
                    onClick={() => setLines((prev) => prev.filter(({ key }) => key !== line.key))}
                  >
                    <X className="size-4" />
                  </Button>
                )}
                <NumberInput
                  aria-label="입고수량"
                  placeholder="수량"
                  decimals={QUANTITY_DECIMALS}
                  value={line.quantity}
                  onChange={(quantity) => updateLine(line.key, { quantity })}
                />
                <NumberInput
                  aria-label="입고단가"
                  placeholder="단가"
                  decimals={PRICE_DECIMALS}
                  value={line.price}
                  onChange={(price) => updateLine(line.key, { price })}
                />
                <span className="col-span-2 text-right text-sm font-semibold text-gray-900 tabular-nums sm:col-span-1">
                  {formatNumber(amountOf(line))}원
                </span>
              </li>
            ))}
          </ul>

          {!receipt && (
            <div className="flex items-center justify-between">
              <Button type="button" variant="ghost" size="sm" onClick={addLine}>
                <Plus className="size-4" />
                품목 줄 추가
              </Button>
              <span className="text-sm text-gray-600">
                합계{' '}
                <strong className="text-gray-900 tabular-nums">
                  {formatNumber(lines.reduce((total, line) => total + amountOf(line), 0))}원
                </strong>
              </span>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {isPending ? <Spinner className="size-4" /> : receipt ? '수정' : '등록'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ReceiptDialog;
