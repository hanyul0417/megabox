import { useState } from 'react';

import {
  useCreateReceiptsMutation,
  useSaveOrderMutation,
  useStockItemsQuery,
  useVendorsQuery,
} from '../api/queries';
import { calculateBoxLine, toText } from '../model/boxLine';
import { formatNumber } from '../model/number';

import BoxLineList from './BoxLineList';
import VendorSelect from './VendorSelect';

import type { OrderDTO, RecommendedItemDTO } from '../api/dto';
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
import SearchBox from '@/shared/components/ui/SearchBox';
import { Spinner } from '@/shared/components/ui/spinner';

/** 품목이 이보다 많으면 검색칸을 보여준다 */
const SEARCH_THRESHOLD = 8;

interface VendorLinesDialogProps {
  /** order: 발주 등록·수정, receipt: 발주 없이 직접 입고 */
  mode: 'order' | 'receipt';
  order?: OrderDTO;
  /** 발주 추천에서 열었을 때 미리 채울 한 업체의 품목 */
  recommended?: RecommendedItemDTO[];
  defaultDate: string;
  onSaved: (date: string) => void;
  onClose: () => void;
}

/** 업체를 고르면 그 업체의 품목이 모두 나오고, 박스 수를 넣은 품목만 저장한다. 열 때마다 새로 마운트해서 사용한다 */
const VendorLinesDialog = ({
  mode,
  order,
  recommended = [],
  defaultDate,
  onSaved,
  onClose,
}: VendorLinesDialogProps) => {
  const isOrder = mode === 'order';
  const [vendorId, setVendorId] = useState<number | null>(
    order?.vendor_id ?? recommended[0]?.vendor_id ?? null,
  );
  const [date, setDate] = useState(order?.order_date ?? defaultDate);
  const [search, setSearch] = useState('');
  const [edits, setEdits] = useState<Record<number, BoxLineEdit>>(() =>
    Object.fromEntries<BoxLineEdit>([
      ...recommended.map((item) => [item.item_id, { quantity: String(item.boxes) }] as const),
      ...(order?.lines ?? []).map(
        (line) =>
          [
            line.item_id,
            {
              quantity: String(line.quantity),
              packSize: String(line.pack_size),
              price: toText(line.unit_price),
            },
          ] as const,
      ),
    ]),
  );
  const { data: vendors = [] } = useVendorsQuery();
  const itemsQuery = useStockItemsQuery();
  const orderMutation = useSaveOrderMutation();
  const receiptMutation = useCreateReceiptsMutation();
  const isPending = orderMutation.isPending || receiptMutation.isPending;

  const lines: BoxLine[] = (itemsQuery.data ?? [])
    .filter((item) => item.vendor_id === vendorId)
    .map((item) => ({
      key: item.id,
      name: item.capacity ? `${item.name} ${item.capacity}` : item.name,
      unit: item.unit,
      quantity: '',
      packSize: String(item.pack_size),
      price: toText(item.last_price),
      ...edits[item.id],
    }));
  const filled = lines
    .map((line) => ({ itemId: line.key, ...calculateBoxLine(line) }))
    .filter(({ quantity }) => quantity > 0);
  const canSave =
    vendorId !== null &&
    date !== '' &&
    filled.length > 0 &&
    filled.every(({ packSize, price }) => packSize > 0 && (isOrder || price !== null)) &&
    !isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave || vendorId === null) return;
    const values = filled.map(({ itemId, quantity, packSize, price }) => ({
      item_id: itemId,
      quantity,
      pack_size: packSize,
      unit_price: price,
    }));
    const options = {
      onSuccess: () => {
        onSaved(date);
        onClose();
      },
    };
    if (isOrder) {
      orderMutation.mutate(
        { id: order?.id, data: { vendor_id: vendorId, order_date: date, lines: values } },
        options,
      );
    } else {
      receiptMutation.mutate(
        {
          received_date: date,
          lines: values.map((line) => ({ ...line, unit_price: line.unit_price ?? 0 })),
        },
        options,
      );
    }
  };

  const keyword = search.trim().toLowerCase();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{isOrder ? (order ? '발주 수정' : '발주 등록') : '직접 입고'}</DialogTitle>
          <DialogDescription>
            {isOrder
              ? '업체를 고르고 발주할 품목에만 박스 수를 넣으세요. 박스 단가를 모르면 비워 두고 입고할 때 넣어도 됩니다.'
              : '발주 없이 들어온 품목을 바로 재고에 넣습니다. 들어온 품목에만 박스 수를 넣으세요.'}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          // 숫자 칸에서 Enter 를 눌러 다 넣기 전에 저장되는 것을 막는다
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault();
          }}
          className="space-y-4"
        >
          <div className="sticky -top-5 z-10 grid grid-cols-2 gap-3 bg-white py-3 sm:-top-6 sm:grid-cols-[200px_176px]">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="lines-vendor">업체</Label>
              <VendorSelect
                id="lines-vendor"
                className="w-full"
                vendors={vendors}
                value={vendorId}
                onChange={setVendorId}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="lines-date">{isOrder ? '발주일' : '입고일'}</Label>
              <Input
                id="lines-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
          </div>

          {lines.length > SEARCH_THRESHOLD && (
            <SearchBox label="품목 검색" value={search} onChange={setSearch} />
          )}
          {vendorId === null || itemsQuery.isLoading || lines.length === 0 ? (
            <p className="rounded-xl bg-gray-50 py-8 text-center text-sm text-muted-foreground">
              {vendorId === null
                ? '업체를 먼저 골라 주세요.'
                : itemsQuery.isLoading
                  ? '품목을 불러오는 중입니다.'
                  : '이 업체에 등록된 품목이 없습니다. 재고 메뉴에서 먼저 추가해 주세요.'}
            </p>
          ) : (
            <BoxLineList
              lines={lines.filter((line) => line.name.toLowerCase().includes(keyword))}
              onChange={(key, edit) =>
                setEdits((prev) => ({ ...prev, [key]: { ...prev[key], ...edit } }))
              }
            />
          )}

          <DialogFooter className="items-center">
            <span className="text-sm text-gray-600 sm:mr-auto">
              품목 {filled.length}개 · 합계{' '}
              <strong className="text-gray-900 tabular-nums">
                {formatNumber(filled.reduce((total, { amount }) => total + amount, 0))}원
              </strong>
            </span>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {isPending ? (
                <Spinner className="size-4" />
              ) : isOrder ? (
                order ? (
                  '수정'
                ) : (
                  '발주'
                )
              ) : (
                '입고'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default VendorLinesDialog;
