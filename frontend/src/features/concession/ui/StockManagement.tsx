import { Plus, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { useStockSheetQuery, useUpdateStockMonthMutation } from '../api/queries';
import { formatNumber, PRICE_DECIMALS, QUANTITY_DECIMALS } from '../model/number';
import { useMonthParam } from '../model/useMonthParam';

import MonthNav from './MonthNav';
import NumberCell from './NumberCell';
import QueryState from './QueryState';
import SearchBox from './SearchBox';
import StockItemDialog from './StockItemDialog';

import type { StockRowDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import { ADMIN_ROUTES } from '@/shared/constants/routes';
import { cn } from '@/shared/lib/utils';

const NUMBER_CELL = 'px-2 py-1.5 text-right tabular-nums';
const NUMBER_HEAD = 'h-9 px-2 text-right';
/** 가로로 밀어도 품목명은 왼쪽에 고정한다 */
const STICKY = 'sticky left-0 z-10 max-w-36 sm:max-w-52';

const sum = (rows: StockRowDTO[], key: 'received_amount' | 'stock_amount') =>
  rows.reduce((total, row) => total + row[key], 0);

const StockManagement = () => {
  const [month, setMonth] = useMonthParam();
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<'new' | StockRowDTO | null>(null);
  const sheetQuery = useStockSheetQuery(month);
  const updateMutation = useUpdateStockMonthMutation();

  const allRows = sheetQuery.data?.rows ?? [];
  const unlinked = sheetQuery.data?.unlinked_products ?? [];
  const keyword = search.trim().toLowerCase();
  const rows = allRows.filter((row) => row.name.toLowerCase().includes(keyword));

  const renderRow = (row: StockRowDTO) => {
    const save =
      (field: 'opening_quantity' | 'actual_quantity' | 'waste_quantity' | 'unit_price') =>
      (value: number | null) =>
        updateMutation.mutateAsync({ month, itemId: row.item_id, data: { [field]: value } });

    return (
      // 월을 바꾸면 입력 중이던 칸이 다음 달로 넘어가지 않게 새로 만든다
      <TableRow key={`${month}-${row.item_id}`}>
        <TableCell className={cn(STICKY, 'bg-white py-1.5')}>
          <button
            type="button"
            onClick={() => setDialog(row)}
            title={`${row.name} 수정`}
            className="flex max-w-full items-baseline gap-1.5 rounded text-left hover:underline"
          >
            <span className="truncate font-semibold text-gray-900">{row.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{row.unit}</span>
          </button>
        </TableCell>
        <TableCell className={NUMBER_CELL}>
          <NumberCell
            label={`${row.name} 전월재고수량`}
            column="opening"
            decimals={QUANTITY_DECIMALS}
            value={row.opening_input}
            autoValue={row.opening_auto}
            onSave={save('opening_quantity')}
          />
        </TableCell>
        <TableCell className={NUMBER_CELL}>{formatNumber(row.received)}</TableCell>
        <TableCell className={NUMBER_CELL}>{formatNumber(row.sold)}</TableCell>
        <TableCell className={cn(NUMBER_CELL, 'bg-mega-soft/60')}>
          <NumberCell
            label={`${row.name} 실재고수량`}
            column="actual"
            decimals={QUANTITY_DECIMALS}
            value={row.actual_input}
            autoValue={row.expected}
            onSave={save('actual_quantity')}
          />
        </TableCell>
        <TableCell className={NUMBER_CELL}>
          <NumberCell
            label={`${row.name} 폐기수량`}
            column="waste"
            decimals={QUANTITY_DECIMALS}
            value={row.waste || null}
            autoValue={0}
            onSave={save('waste_quantity')}
            className="w-20"
          />
        </TableCell>
        <TableCell
          className={cn(
            NUMBER_CELL,
            row.difference === null
              ? 'text-gray-400'
              : row.difference < 0
                ? 'font-semibold text-danger'
                : row.difference > 0 && 'font-semibold text-info',
          )}
        >
          {row.difference === null
            ? '-'
            : `${row.difference > 0 ? '+' : ''}${formatNumber(row.difference)}`}
        </TableCell>
        <TableCell className={NUMBER_CELL}>
          <NumberCell
            label={`${row.name} 입고단가`}
            column="price"
            decimals={PRICE_DECIMALS}
            value={row.unit_price_input}
            autoValue={row.unit_price_auto}
            onSave={save('unit_price')}
          />
        </TableCell>
        <TableCell className={NUMBER_CELL}>{formatNumber(row.received_amount)}</TableCell>
        <TableCell className={cn(NUMBER_CELL, 'pr-4 font-semibold text-gray-900')}>
          {formatNumber(row.stock_amount)}
        </TableCell>
      </TableRow>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthNav month={month} onChange={setMonth} />
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <SearchBox label="품목 검색" value={search} onChange={setSearch} />
          <Button className="w-full sm:w-auto" onClick={() => setDialog('new')}>
            <Plus className="size-4" />
            품목 추가
          </Button>
        </div>
      </div>

      {unlinked.length > 0 && (
        <p className="flex items-start gap-2 rounded-xl bg-warning-bg p-3 text-sm text-gray-800">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
          <span>
            판매한 상품 중 {unlinked.length}개는 구성이 없어 재고에서 빠지지 않았습니다 (
            {unlinked.slice(0, 3).join(', ')}
            {unlinked.length > 3 && ' 등'}).{' '}
            <Link
              to={ADMIN_ROUTES.CONCESSION_PRODUCTS}
              className="font-semibold text-mega-secondary underline"
            >
              상품에서 구성 넣기
            </Link>
          </span>
        </p>
      )}

      <QueryState query={sheetQuery}>
        {rows.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {allRows.length > 0
              ? '검색 결과가 없습니다.'
              : '재고 품목이 없습니다. 품목 추가를 눌러 시작하세요.'}
          </p>
        ) : (
          <>
            <div className="overflow-hidden rounded-xl border border-gray-200">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead rowSpan={2} className={cn(STICKY, 'bg-gray-50')}>
                      품목
                    </TableHead>
                    <TableHead rowSpan={2} className={NUMBER_HEAD}>
                      전월재고수량
                    </TableHead>
                    <TableHead rowSpan={2} className={NUMBER_HEAD}>
                      당월입고수량
                    </TableHead>
                    <TableHead rowSpan={2} className={NUMBER_HEAD}>
                      당월판매수량
                    </TableHead>
                    <TableHead rowSpan={2} className={NUMBER_HEAD}>
                      실재고수량
                    </TableHead>
                    <TableHead colSpan={2} className="h-8 border-b border-gray-200 text-center">
                      로스
                    </TableHead>
                    <TableHead rowSpan={2} className={NUMBER_HEAD}>
                      입고단가
                    </TableHead>
                    <TableHead rowSpan={2} className={NUMBER_HEAD}>
                      입고금액
                    </TableHead>
                    <TableHead rowSpan={2} className={cn(NUMBER_HEAD, 'pr-4')}>
                      실재고 합계
                    </TableHead>
                  </TableRow>
                  <TableRow>
                    <TableHead className={cn(NUMBER_HEAD, 'h-8')}>폐기</TableHead>
                    <TableHead className={cn(NUMBER_HEAD, 'h-8')}>차이</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>{rows.map(renderRow)}</TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell className={cn(STICKY, 'bg-gray-50 font-bold')}>합계</TableCell>
                    <TableCell colSpan={7} />
                    <TableCell className="px-2 text-right font-bold tabular-nums">
                      {formatNumber(sum(rows, 'received_amount'))}
                    </TableCell>
                    <TableCell className="px-2 pr-4 text-right font-bold text-mega tabular-nums">
                      {formatNumber(sum(rows, 'stock_amount'))}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
            <ul className="list-disc space-y-1 pl-4 text-xs text-gray-500">
              <li>
                흐린 숫자는 자동으로 계산된 값입니다. 고치면 진하게 바뀌고, 지우면 되돌아갑니다.
              </li>
              <li>
                실재고를 입력하지 않으면 전월재고 + 입고 − 판매 − 폐기로 계산한 수량을 씁니다.
                차이는 입력한 실재고에서 이 수량을 뺀 값입니다.
              </li>
              <li>실재고 합계 = 실재고수량 × 입고단가. 실재고는 다음 달 전월재고로 넘어갑니다.</li>
            </ul>
          </>
        )}
      </QueryState>

      {dialog && (
        <StockItemDialog
          item={
            dialog === 'new'
              ? undefined
              : { id: dialog.item_id, name: dialog.name, unit: dialog.unit }
          }
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
};

export default StockManagement;
