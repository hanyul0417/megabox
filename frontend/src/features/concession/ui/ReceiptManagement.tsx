import { format } from 'date-fns';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { useDeleteReceiptMutation, useReceiptsQuery } from '../api/queries';
import { formatBoxes } from '../model/boxLine';
import { formatNumber } from '../model/number';

import PendingOrders from './PendingOrders';
import ReceiptDialog from './ReceiptDialog';
import VendorLinesDialog from './VendorLinesDialog';

import type { ReceiptDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import MonthNav from '@/shared/components/ui/MonthNav';
import QueryState from '@/shared/components/ui/QueryState';
import SearchBox from '@/shared/components/ui/SearchBox';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import { useMonthParam } from '@/shared/lib/useMonthParam';

type OpenDialog = { type: 'create' } | { type: 'edit' | 'delete'; receipt: ReceiptDTO };

const ReceiptManagement = () => {
  const [month, setMonth] = useMonthParam();
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const receiptsQuery = useReceiptsQuery(month);
  const deleteMutation = useDeleteReceiptMutation();
  const closeDialog = () => setDialog(null);

  const keyword = search.trim().toLowerCase();
  const receipts = (receiptsQuery.data ?? []).filter((receipt) =>
    `${receipt.vendor_name} ${receipt.item_name}`.toLowerCase().includes(keyword),
  );
  const today = format(new Date(), 'yyyy-MM-dd');
  const defaultDate = today.startsWith(month) ? today : `${month}-01`;

  // 다른 달 날짜로 저장했으면 그 달을 보여준다
  const showMonthOf = (date: string) => {
    if (!date.startsWith(month)) setMonth(date.slice(0, 7));
  };

  return (
    <div className="space-y-4">
      <PendingOrders />

      <h2 className="pt-4 text-sm font-semibold text-muted-foreground">입고 내역</h2>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthNav month={month} onChange={setMonth} />
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <SearchBox label="업체, 품목 검색" value={search} onChange={setSearch} />
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => setDialog({ type: 'create' })}
          >
            <Plus className="size-4" />
            직접 입고
          </Button>
        </div>
      </div>

      <QueryState query={receiptsQuery}>
        {receipts.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {keyword ? '검색 결과가 없습니다.' : '이 달의 입고 내역이 없습니다.'}
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>입고일</TableHead>
                  <TableHead>업체</TableHead>
                  <TableHead>품목</TableHead>
                  <TableHead className="text-right">입고수량</TableHead>
                  <TableHead className="text-right">개당 단가</TableHead>
                  <TableHead className="text-right">입고금액</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {receipts.map((receipt) => (
                  <TableRow key={receipt.id}>
                    <TableCell className="py-1.5 text-gray-600 tabular-nums">
                      {receipt.received_date}
                    </TableCell>
                    <TableCell className="py-1.5 text-gray-600">{receipt.vendor_name}</TableCell>
                    <TableCell className="py-1.5 font-semibold text-gray-900">
                      {receipt.item_name}
                    </TableCell>
                    <TableCell className="py-1.5 text-right tabular-nums">
                      {formatBoxes(receipt.quantity, receipt.pack_size, receipt.unit)}
                    </TableCell>
                    <TableCell className="py-1.5 text-right tabular-nums">
                      {formatNumber(
                        Math.round((receipt.unit_price / receipt.pack_size) * 100) / 100,
                      )}
                    </TableCell>
                    <TableCell className="py-1.5 text-right font-semibold text-gray-900 tabular-nums">
                      {formatNumber(receipt.amount)}
                    </TableCell>
                    <TableCell className="py-1.5 text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`${receipt.item_name} 입고 수정`}
                        onClick={() => setDialog({ type: 'edit', receipt })}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-gray-400 hover:bg-red-50 hover:text-red-500"
                        aria-label={`${receipt.item_name} 입고 삭제`}
                        onClick={() => setDialog({ type: 'delete', receipt })}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={5} className="font-bold">
                    합계
                  </TableCell>
                  <TableCell className="text-right font-bold text-mega tabular-nums">
                    {formatNumber(receipts.reduce((total, { amount }) => total + amount, 0))}
                  </TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        )}
      </QueryState>

      {dialog?.type === 'create' && (
        <VendorLinesDialog
          mode="receipt"
          defaultDate={defaultDate}
          onSaved={showMonthOf}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'edit' && (
        <ReceiptDialog receipt={dialog.receipt} onSaved={showMonthOf} onClose={closeDialog} />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          open
          title="입고 내역을 삭제하시겠습니까?"
          description={`${dialog.receipt.received_date} ${dialog.receipt.item_name} ${formatBoxes(dialog.receipt.quantity, dialog.receipt.pack_size, dialog.receipt.unit)} 입고가 삭제되고 재고에서도 빠집니다.${dialog.receipt.order_line_id === null ? '' : ' 발주한 품목은 다시 입고 확인에 나타납니다.'}`}
          confirmLabel="삭제"
          variant="destructive"
          isPending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(dialog.receipt.id, { onSuccess: closeDialog })}
          onCancel={closeDialog}
        />
      )}
    </div>
  );
};

export default ReceiptManagement;
