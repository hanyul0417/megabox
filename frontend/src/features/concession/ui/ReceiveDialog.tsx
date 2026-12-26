import { format } from 'date-fns';
import { useState } from 'react';

import { useReceiveOrderLinesMutation, useStockItemsQuery } from '../api/queries';
import { calculateBoxLine, toText } from '../model/boxLine';
import { formatNumber } from '../model/number';

import BoxLineList from './BoxLineList';

import type { OrderLineDTO } from '../api/dto';
import type { BoxLine, BoxLineEdit } from '../model/boxLine';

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

interface RestChoice {
  rest: 'later' | 'missing';
  expectedDate: string;
}

const DEFAULT_REST: RestChoice = { rest: 'later', expectedDate: '' };

interface ReceiveDialogProps {
  vendorName: string;
  lines: OrderLineDTO[];
  onClose: () => void;
}

/** 발주한 품목이 들어왔을 때 실제 수량과 단가를 확인한다. 열 때마다 새로 마운트해서 사용한다 */
const ReceiveDialog = ({ vendorName, lines: orderLines, onClose }: ReceiveDialogProps) => {
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [edits, setEdits] = useState<Record<number, BoxLineEdit>>({});
  const [rests, setRests] = useState<Record<number, RestChoice>>({});
  const { data: items = [] } = useStockItemsQuery();
  const receiveMutation = useReceiveOrderLinesMutation();

  const lines = orderLines.map((line): BoxLine & { remaining: number } => ({
    key: line.id,
    name: line.item_name,
    unit: line.unit,
    remaining: line.remaining,
    quantity: String(line.remaining),
    packSize: String(line.pack_size),
    // 발주할 때 단가를 비웠으면 최근 단가를 채운다
    price: toText(line.unit_price ?? items.find(({ id }) => id === line.item_id)?.last_price),
    ...edits[line.id],
  }));
  const filled = lines
    .map((line) => ({ lineId: line.key, remaining: line.remaining, ...calculateBoxLine(line) }))
    .filter(({ quantity }) => quantity > 0);
  const canSave =
    date !== '' &&
    filled.length > 0 &&
    filled.every(({ packSize, price }) => packSize > 0 && price !== null) &&
    !receiveMutation.isPending;

  const setRest = (key: number, change: Partial<RestChoice>) =>
    setRests((prev) => ({ ...prev, [key]: { ...DEFAULT_REST, ...prev[key], ...change } }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    receiveMutation.mutate(
      {
        received_date: date,
        lines: filled.map(({ lineId, remaining, quantity, packSize, price }) => {
          const choice = quantity < remaining ? (rests[lineId] ?? DEFAULT_REST) : null;
          return {
            line_id: lineId,
            remaining,
            quantity,
            pack_size: packSize,
            unit_price: price ?? 0,
            rest: choice?.rest ?? null,
            expected_date: (choice?.rest === 'later' && choice.expectedDate) || null,
          };
        }),
      },
      { onSuccess: onClose },
    );
  };

  const renderRest = (line: BoxLine & { remaining: number }) => {
    const { quantity } = calculateBoxLine(line);
    if (quantity >= line.remaining) return null;
    if (quantity === 0) {
      return <p className="mt-2 text-xs text-gray-500">비워 두면 입고 대기로 남습니다.</p>;
    }
    const { rest, expectedDate } = rests[line.key] ?? DEFAULT_REST;
    return (
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-warning-bg px-3 py-2 text-sm">
        <span className="font-medium text-gray-900">
          나머지 {formatNumber(Number((line.remaining - quantity).toFixed(3)))}박스
        </span>
        {(
          [
            ['later', '추후 입고'],
            ['missing', '안 들어옴'],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className="flex cursor-pointer items-center gap-1.5">
            <input
              type="radio"
              name={`rest-${line.key}`}
              className="size-4 accent-mega"
              checked={rest === value}
              onChange={() => setRest(line.key, { rest: value })}
            />
            {label}
          </label>
        ))}
        {rest === 'later' && (
          <Input
            type="date"
            aria-label={`${line.name} 추후 입고 예정일`}
            className="h-9 w-40"
            value={expectedDate}
            onChange={(e) => setRest(line.key, { expectedDate: e.target.value })}
          />
        )}
      </div>
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>입고 확인</DialogTitle>
          <DialogDescription>
            {vendorName} · 실제로 들어온 박스 수와 단가를 확인해 주세요.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={handleSubmit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="receive-date">입고일</Label>
            <Input
              id="receive-date"
              type="date"
              className="sm:w-44"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <BoxLineList
            lines={lines}
            onChange={(key, edit) =>
              setEdits((prev) => ({ ...prev, [key]: { ...prev[key], ...edit } }))
            }
            renderExtra={renderRest}
          />
          <DialogFooter className="items-center">
            <span className="text-sm text-gray-600 sm:mr-auto">
              합계{' '}
              <strong className="text-gray-900 tabular-nums">
                {formatNumber(filled.reduce((total, { amount }) => total + amount, 0))}원
              </strong>
            </span>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {receiveMutation.isPending ? <Spinner className="size-4" /> : '들어옴'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ReceiveDialog;
