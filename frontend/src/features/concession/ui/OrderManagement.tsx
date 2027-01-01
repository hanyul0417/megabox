import { format } from 'date-fns';
import { Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';

import {
  useDeleteOrderMutation,
  useOrdersQuery,
  useSetOrderLineStatusMutation,
} from '../api/queries';
import { formatBoxes } from '../model/boxLine';
import { formatNumber } from '../model/number';
import { STICKY_VENDOR } from '../model/sticky';

import OrderLineBadge from './OrderLineBadge';
import OrderRecommendations from './OrderRecommendations';
import VendorLinesDialog from './VendorLinesDialog';

import type { OrderDTO, RecommendedItemDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import MonthNav from '@/shared/components/ui/MonthNav';
import QueryState from '@/shared/components/ui/QueryState';
import { useMonthParam } from '@/shared/lib/useMonthParam';
import { cn } from '@/shared/lib/utils';

type OpenDialog =
  | { type: 'create'; recommended?: RecommendedItemDTO[] }
  | { type: 'edit' | 'delete'; order: OrderDTO };

const OrderManagement = () => {
  const [month, setMonth] = useMonthParam();
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const ordersQuery = useOrdersQuery(month);
  const deleteMutation = useDeleteOrderMutation();
  const statusMutation = useSetOrderLineStatusMutation();
  const orders = ordersQuery.data ?? [];
  const closeDialog = () => setDialog(null);

  const today = format(new Date(), 'yyyy-MM-dd');
  const defaultDate = today.startsWith(month) ? today : `${month}-01`;

  const renderOrder = (order: OrderDTO) => {
    // 하나라도 들어온 발주는 입고 내역과 어긋나지 않게 고칠 수 없다
    const isEditable = order.lines.every(({ received }) => received === 0);
    const total = order.lines.reduce(
      (sum, { quantity, unit_price }) => sum + Math.round(quantity * (unit_price ?? 0)),
      0,
    );

    return (
      <li key={order.id} className="overflow-clip rounded-xl border border-gray-200">
        <div
          className={cn(
            STICKY_VENDOR,
            'flex min-h-12 flex-wrap items-center gap-x-3 border-b border-gray-200 bg-gray-50 py-1.5 pr-2 pl-4 text-sm',
          )}
        >
          <span className="font-bold text-gray-900">{order.vendor_name}</span>
          <span className="text-gray-600 tabular-nums">{order.order_date}</span>
          <span className="ml-auto font-semibold text-gray-900 tabular-nums">
            {formatNumber(total)}원
          </span>
          {isEditable && (
            <span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`${order.vendor_name} 발주 수정`}
                onClick={() => setDialog({ type: 'edit', order })}
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-gray-400 hover:bg-red-50 hover:text-red-500"
                aria-label={`${order.vendor_name} 발주 삭제`}
                onClick={() => setDialog({ type: 'delete', order })}
              >
                <Trash2 className="size-4" />
              </Button>
            </span>
          )}
        </div>
        <ul className="divide-y divide-gray-100">
          {order.lines.map((line) => (
            <li
              key={line.id}
              className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-sm"
            >
              <span className="min-w-0 flex-1 basis-44">
                <span className="font-semibold text-gray-900">{line.item_name}</span>{' '}
                <span className="text-gray-600 tabular-nums">
                  {formatBoxes(line.quantity, line.pack_size, line.unit)}
                </span>
              </span>
              <OrderLineBadge line={line} />
              {line.status === 'missing' && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={statusMutation.isPending}
                  onClick={() =>
                    statusMutation.mutate({ id: line.id, data: { status: 'waiting' } })
                  }
                >
                  <RotateCcw className="size-4" />
                  다시 대기
                </Button>
              )}
            </li>
          ))}
        </ul>
      </li>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthNav month={month} onChange={setMonth} />
        <Button className="w-full sm:w-auto" onClick={() => setDialog({ type: 'create' })}>
          <Plus className="size-4" />
          발주 등록
        </Button>
      </div>

      <OrderRecommendations onOrder={(recommended) => setDialog({ type: 'create', recommended })} />

      <QueryState query={ordersQuery}>
        {orders.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            이 달의 발주가 없습니다.
          </p>
        ) : (
          <ul className="space-y-3">{orders.map(renderOrder)}</ul>
        )}
      </QueryState>

      {(dialog?.type === 'create' || dialog?.type === 'edit') && (
        <VendorLinesDialog
          mode="order"
          order={dialog.type === 'edit' ? dialog.order : undefined}
          recommended={dialog.type === 'create' ? dialog.recommended : undefined}
          // 추천은 보고 있는 달과 상관없이 지금 재고가 기준이다
          defaultDate={dialog.type === 'create' && dialog.recommended ? today : defaultDate}
          onSaved={(date) => {
            if (!date.startsWith(month)) setMonth(date.slice(0, 7));
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          open
          title="발주를 삭제하시겠습니까?"
          description={`${dialog.order.order_date} ${dialog.order.vendor_name} 발주(품목 ${dialog.order.lines.length}개)가 삭제되고 입고 확인에서도 빠집니다.`}
          confirmLabel="삭제"
          variant="destructive"
          isPending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(dialog.order.id, { onSuccess: closeDialog })}
          onCancel={closeDialog}
        />
      )}
    </div>
  );
};

export default OrderManagement;
