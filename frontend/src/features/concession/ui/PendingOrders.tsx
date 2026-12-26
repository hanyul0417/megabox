import { Check } from 'lucide-react';
import { useState } from 'react';

import { usePendingOrdersQuery, useSetOrderLineStatusMutation } from '../api/queries';
import { formatBoxes } from '../model/boxLine';

import OrderLineBadge from './OrderLineBadge';
import ReceiveDialog from './ReceiveDialog';

import type { OrderDTO, OrderLineDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import QueryState from '@/shared/components/ui/QueryState';
import { Spinner } from '@/shared/components/ui/spinner';

type OpenDialog =
  | { type: 'receive'; vendorName: string; lines: OrderLineDTO[] }
  | { type: 'later' | 'missing'; line: OrderLineDTO };

/** 발주했지만 아직 들어오지 않은 품목. 월과 상관없이 모두 보여준다 */
const PendingOrders = () => {
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [expectedDate, setExpectedDate] = useState('');
  const pendingQuery = usePendingOrdersQuery();
  const statusMutation = useSetOrderLineStatusMutation();
  const orders = pendingQuery.data ?? [];
  const closeDialog = () => setDialog(null);

  const renderLine = (order: OrderDTO, line: OrderLineDTO) => (
    <li key={line.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
      <div className="min-w-0 flex-1 basis-52">
        <p className="text-sm text-gray-900">
          <span className="font-semibold">{line.item_name}</span>{' '}
          <span className="text-gray-600 tabular-nums">
            {formatBoxes(line.remaining, line.pack_size, line.unit)}
          </span>
        </p>
        <div className="mt-1">
          <OrderLineBadge line={line} />
        </div>
      </div>
      <div className="flex gap-1.5">
        <Button
          size="sm"
          onClick={() =>
            setDialog({ type: 'receive', vendorName: order.vendor_name, lines: [line] })
          }
        >
          <Check className="size-4" />
          들어옴
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setExpectedDate(line.expected_date ?? '');
            setDialog({ type: 'later', line });
          }}
        >
          추후 입고
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="text-red-500 hover:bg-red-50 hover:text-red-600"
          onClick={() => setDialog({ type: 'missing', line })}
        >
          안 들어옴
        </Button>
      </div>
    </li>
  );

  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold text-muted-foreground">입고 확인</h2>
      <QueryState query={pendingQuery}>
        {orders.length === 0 ? (
          <p className="rounded-xl bg-gray-50 py-8 text-center text-sm text-muted-foreground">
            입고를 기다리는 발주가 없습니다.
          </p>
        ) : (
          <ul className="space-y-3">
            {orders.map((order) => (
              <li key={order.id} className="overflow-hidden rounded-xl border border-gray-200">
                <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-gray-50 py-1.5 pr-2 pl-4">
                  <p className="min-w-0 text-sm text-gray-600">
                    <span className="mr-2 font-bold text-gray-900">{order.vendor_name}</span>
                    <span className="whitespace-nowrap tabular-nums">{order.order_date} 발주</span>
                  </p>
                  {order.lines.length > 1 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-mega-secondary"
                      onClick={() =>
                        setDialog({
                          type: 'receive',
                          vendorName: order.vendor_name,
                          lines: order.lines,
                        })
                      }
                    >
                      <Check className="size-4" />
                      모두 들어옴
                    </Button>
                  )}
                </div>
                <ul className="divide-y divide-gray-100">
                  {order.lines.map((line) => renderLine(order, line))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </QueryState>

      {dialog?.type === 'receive' && (
        <ReceiveDialog vendorName={dialog.vendorName} lines={dialog.lines} onClose={closeDialog} />
      )}
      {dialog?.type === 'later' && (
        <Dialog open onOpenChange={(open) => !open && closeDialog()}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>추후 입고</DialogTitle>
              <DialogDescription>
                {dialog.line.item_name} 품목이 언제 들어올지 적어 두세요. 모르면 비워도 됩니다.
              </DialogDescription>
            </DialogHeader>
            <Input
              type="date"
              aria-label="입고 예정일"
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
            />
            <DialogFooter>
              <Button variant="outline" onClick={closeDialog}>
                취소
              </Button>
              <Button
                disabled={statusMutation.isPending}
                onClick={() =>
                  statusMutation.mutate(
                    {
                      id: dialog.line.id,
                      data: { status: 'later', expected_date: expectedDate || null },
                    },
                    { onSuccess: closeDialog },
                  )
                }
              >
                {statusMutation.isPending ? <Spinner className="size-4" /> : '저장'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {dialog?.type === 'missing' && (
        <ConfirmDialog
          open
          title="들어오지 않은 것으로 처리하시겠습니까?"
          description={`${dialog.line.item_name} ${formatBoxes(dialog.line.remaining, dialog.line.pack_size, dialog.line.unit)}은 재고에 들어가지 않습니다. 발주 메뉴에서 되돌릴 수 있습니다.`}
          confirmLabel="안 들어옴"
          variant="destructive"
          isPending={statusMutation.isPending}
          onConfirm={() =>
            statusMutation.mutate(
              { id: dialog.line.id, data: { status: 'missing' } },
              { onSuccess: closeDialog },
            )
          }
          onCancel={closeDialog}
        />
      )}
    </section>
  );
};

export default PendingOrders;
