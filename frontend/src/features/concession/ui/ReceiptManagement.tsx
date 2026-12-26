import { format } from 'date-fns';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { useDeleteReceiptMutation, useReceiptsQuery } from '../api/queries';
import { formatNumber } from '../model/number';
import { useMonthParam } from '../model/useMonthParam';

import MonthNav from './MonthNav';
import QueryState from './QueryState';
import ReceiptDialog from './ReceiptDialog';
import SearchBox from './SearchBox';

import type { ReceiptDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';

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
    receipt.item_name.toLowerCase().includes(keyword),
  );
  const today = format(new Date(), 'yyyy-MM-dd');
  const defaultDate = today.startsWith(month) ? today : `${month}-01`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthNav month={month} onChange={setMonth} />
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <SearchBox label="품목 검색" value={search} onChange={setSearch} />
          <Button className="w-full sm:w-auto" onClick={() => setDialog({ type: 'create' })}>
            <Plus className="size-4" />
            입고 등록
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
                  <TableHead>품목</TableHead>
                  <TableHead className="text-right">입고수량</TableHead>
                  <TableHead className="text-right">입고단가</TableHead>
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
                    <TableCell className="py-1.5 font-semibold text-gray-900">
                      {receipt.item_name}
                    </TableCell>
                    <TableCell className="py-1.5 text-right tabular-nums">
                      {formatNumber(receipt.quantity)}{' '}
                      <span className="text-xs text-muted-foreground">{receipt.unit}</span>
                    </TableCell>
                    <TableCell className="py-1.5 text-right tabular-nums">
                      {formatNumber(receipt.unit_price)}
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
                  <TableCell colSpan={4} className="font-bold">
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

      {(dialog?.type === 'create' || dialog?.type === 'edit') && (
        <ReceiptDialog
          receipt={dialog.type === 'edit' ? dialog.receipt : undefined}
          defaultDate={defaultDate}
          // 다른 달 날짜로 저장했으면 그 달을 보여준다
          onSaved={(date) => {
            if (!date.startsWith(month)) setMonth(date.slice(0, 7));
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          open
          title="입고 내역을 삭제하시겠습니까?"
          description={`${dialog.receipt.received_date} ${dialog.receipt.item_name} ${formatNumber(dialog.receipt.quantity)}${dialog.receipt.unit} 입고가 삭제되고 재고에서도 빠집니다.`}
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
