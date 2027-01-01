import { Building2, EllipsisVertical, Pencil, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { Fragment, useState } from 'react';
import { Link } from 'react-router';

import {
  useDeleteVendorMutation,
  useDownloadStockTemplateMutation,
  useExportStockMutation,
  useStockItemsQuery,
  useStockSheetQuery,
  useUpdateStockMonthMutation,
  useUploadStockMutation,
  useVendorsQuery,
} from '../api/queries';
import { formatNumber, PRICE_DECIMALS, QUANTITY_DECIMALS } from '../model/number';

import NumberCell from './NumberCell';
import StockItemDialog from './StockItemDialog';
import VendorDialog from './VendorDialog';
import VendorSelect from './VendorSelect';

import type { StockItemDTO, StockRowDTO, VendorDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu';
import ExcelButtons from '@/shared/components/ui/ExcelButtons';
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
import { ADMIN_ROUTES } from '@/shared/constants/routes';
import { useMonthParam } from '@/shared/lib/useMonthParam';
import { cn } from '@/shared/lib/utils';

const NUMBER_CELL = 'px-2 py-1.5 text-right tabular-nums';
const NUMBER_HEAD = 'h-9 px-2 text-right';
/** 가로로 밀어도 품목명은 왼쪽에 고정한다 */
const STICKY = 'sticky left-0 z-10 max-w-36 sm:max-w-52';
/**
 * 표 안에서 스크롤해 열 제목과 보고 있는 업체를 위에 고정한다.
 * 높이는 페이지를 끝까지 내려도 표 윗부분이 화면에 남도록 아래 안내문만큼 뺀 값이고,
 * scroll-pt 는 입력 칸이 고정된 줄에 가리지 않게 한다
 */
const FROZEN_TABLE =
  'isolate *:data-[slot=table-container]:max-h-[calc(100dvh-17rem)] lg:*:data-[slot=table-container]:max-h-[calc(100dvh-11rem)] *:data-[slot=table-container]:scroll-pt-28';

/** 서버가 항상 만들어 두는 기본 업체. 이름을 바꾸거나 삭제할 수 없다 */
const DEFAULT_VENDOR = '기타';

type OpenDialog =
  | { type: 'item'; item?: StockItemDTO; vendorId: number | null }
  | { type: 'vendor'; vendor?: VendorDTO }
  | { type: 'deleteVendor'; vendor: VendorDTO };

const sum = (rows: StockRowDTO[], key: 'received_amount' | 'stock_amount') =>
  rows.reduce((total, row) => total + row[key], 0);

const StockManagement = () => {
  const [month, setMonth] = useMonthParam();
  const [search, setSearch] = useState('');
  const [vendorId, setVendorId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const sheetQuery = useStockSheetQuery(month);
  const vendorsQuery = useVendorsQuery();
  const { data: items = [] } = useStockItemsQuery();
  const updateMutation = useUpdateStockMonthMutation();
  const deleteVendorMutation = useDeleteVendorMutation();
  const uploadMutation = useUploadStockMutation();
  const templateMutation = useDownloadStockTemplateMutation();
  const exportMutation = useExportStockMutation();
  const closeDialog = () => setDialog(null);

  const vendors = vendorsQuery.data ?? [];
  const allRows = sheetQuery.data?.rows ?? [];
  const unlinked = sheetQuery.data?.unlinked_products ?? [];
  const keyword = search.trim().toLowerCase();
  const rows = allRows.filter(
    (row) =>
      row.name.toLowerCase().includes(keyword) && (vendorId === null || row.vendor_id === vendorId),
  );
  // 삭제한 업체라도 지난달 기록이 있으면 함께 보여준다
  const groups = [
    ...vendors,
    ...rows
      .filter(
        (row, index) =>
          !vendors.some(({ id }) => id === row.vendor_id) &&
          rows.findIndex(({ vendor_id }) => vendor_id === row.vendor_id) === index,
      )
      .map((row): VendorDTO => ({ id: row.vendor_id, name: row.vendor_name })),
  ]
    .filter(({ id }) => vendorId === null || id === vendorId)
    .map((vendor) => ({ vendor, rows: rows.filter((row) => row.vendor_id === vendor.id) }))
    // 새로 만든 업체에 품목을 넣을 수 있게 빈 업체도 보여주되, 검색 중에는 숨긴다
    .filter((group) => group.rows.length > 0 || !keyword);

  const renderVendor = ({ vendor, rows: vendorRows }: (typeof groups)[number]) => (
    // 열 제목 바로 아래에 (틈이 보이지 않게 조금 겹쳐) 고정한다
    <TableRow className="sticky top-15 z-20 bg-gray-100 hover:bg-gray-100">
      <TableCell className={cn(STICKY, 'bg-gray-100 py-1')}>
        <span className="flex items-center gap-1.5 font-bold text-gray-900">
          <span className="truncate" title={vendor.name}>
            {vendor.name}
          </span>
          <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
            {vendorRows.length}
          </span>
        </span>
      </TableCell>
      <TableCell colSpan={7} className="px-2 py-1">
        {vendors.some(({ id }) => id === vendor.id) && (
          <span className="flex items-center">
            <Button
              variant="ghost"
              size="sm"
              className="text-mega-secondary"
              aria-label={`${vendor.name}에 품목 추가`}
              onClick={() => setDialog({ type: 'item', vendorId: vendor.id })}
            >
              <Plus className="size-4" />
              품목
            </Button>
            {vendor.name !== DEFAULT_VENDOR && (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-gray-400"
                    aria-label={`${vendor.name} 업체 메뉴`}
                  >
                    <EllipsisVertical className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem onSelect={() => setDialog({ type: 'vendor', vendor })}>
                    <Pencil className="size-4" />
                    이름 변경
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => setDialog({ type: 'deleteVendor', vendor })}
                  >
                    <Trash2 className="size-4" />
                    업체 삭제
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </span>
        )}
      </TableCell>
      <TableCell className={cn(NUMBER_CELL, 'font-semibold text-gray-600')}>
        {formatNumber(sum(vendorRows, 'received_amount'))}
      </TableCell>
      <TableCell className={cn(NUMBER_CELL, 'pr-4 font-bold text-gray-900')}>
        {formatNumber(sum(vendorRows, 'stock_amount'))}
      </TableCell>
    </TableRow>
  );

  const renderRow = (row: StockRowDTO) => {
    const save =
      (field: 'opening_quantity' | 'actual_quantity' | 'waste_quantity' | 'unit_price') =>
      (value: number | null) =>
        updateMutation.mutateAsync({ month, itemId: row.item_id, data: { [field]: value } });

    const item = items.find(({ id }) => id === row.item_id);

    return (
      // 월을 바꾸면 입력 중이던 칸이 다음 달로 넘어가지 않게 새로 만든다
      <TableRow key={`${month}-${row.item_id}`}>
        <TableCell className={cn(STICKY, 'bg-white py-1.5')}>
          <button
            type="button"
            disabled={!item}
            onClick={() => item && setDialog({ type: 'item', item, vendorId: item.vendor_id })}
            title={`${row.name} 수정`}
            className="block max-w-full rounded text-left enabled:hover:underline"
          >
            <span className="flex items-baseline gap-1.5">
              <span className="truncate font-semibold text-gray-900">{row.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{row.unit}</span>
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {row.product_count === 0 && <span className="text-warning">상품 연결 없음</span>}
              {[
                row.product_count > 0 && `상품 ${row.product_count}개`,
                row.capacity,
                row.pack_size !== 1 && `박스 ${formatNumber(row.pack_size)}`,
              ]
                .filter(Boolean)
                .map((text, index) => (
                  <Fragment key={index}>
                    {(index > 0 || row.product_count === 0) && ' · '}
                    {text}
                  </Fragment>
                ))}
            </span>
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
        <div className="flex w-full flex-wrap gap-2 *:[button]:flex-1 sm:w-auto sm:*:[button]:flex-none">
          <ExcelButtons
            onDownloadTemplate={() => templateMutation.mutate(month)}
            isDownloading={templateMutation.isPending}
            onSelectFile={(file) => uploadMutation.mutate({ month, file })}
            isUploading={uploadMutation.isPending}
            onExport={() => exportMutation.mutate(month)}
            isExporting={exportMutation.isPending}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 *:[button]:flex-1 sm:*:[button]:flex-none">
        <VendorSelect
          allowAll
          className="w-full sm:w-44"
          vendors={vendors}
          value={vendorId}
          onChange={setVendorId}
        />
        <SearchBox label="품목 검색" value={search} onChange={setSearch} />
        <Button
          variant="outline"
          className="sm:ml-auto"
          onClick={() => setDialog({ type: 'vendor' })}
        >
          <Building2 className="size-4" />
          업체 추가
        </Button>
        <Button onClick={() => setDialog({ type: 'item', vendorId })}>
          <Plus className="size-4" />
          품목 추가
        </Button>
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
        {groups.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">검색 결과가 없습니다.</p>
        ) : (
          <>
            <div className={cn(FROZEN_TABLE, 'overflow-hidden rounded-xl border border-gray-200')}>
              <Table>
                <TableHeader className="sticky top-0 z-30">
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
                      입고단가(개당)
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
                <TableBody>
                  {groups.map((group) => (
                    <Fragment key={group.vendor.id}>
                      {renderVendor(group)}
                      {group.rows.map(renderRow)}
                    </Fragment>
                  ))}
                </TableBody>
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
              <li>
                입고단가는 박스 단가를 박스당 수량으로 나눈 개당 금액입니다. 고치면 이 달 계산에만
                쓰입니다.
              </li>
              <li>실재고 합계 = 실재고수량 × 입고단가. 실재고는 다음 달 전월재고로 넘어갑니다.</li>
            </ul>
          </>
        )}
      </QueryState>

      {dialog?.type === 'item' && (
        <StockItemDialog
          item={dialog.item}
          defaultVendorId={dialog.vendorId}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'vendor' && <VendorDialog vendor={dialog.vendor} onClose={closeDialog} />}
      {dialog?.type === 'deleteVendor' && (
        <ConfirmDialog
          open
          title="업체를 삭제하시겠습니까?"
          description={`'${dialog.vendor.name}' 업체가 목록에서 빠집니다. 품목이 있으면 다른 업체로 옮긴 뒤 삭제할 수 있습니다.`}
          confirmLabel="삭제"
          variant="destructive"
          isPending={deleteVendorMutation.isPending}
          onConfirm={() =>
            deleteVendorMutation.mutate(dialog.vendor.id, {
              onSuccess: () => {
                setVendorId(null);
                closeDialog();
              },
            })
          }
          onCancel={closeDialog}
        />
      )}
    </div>
  );
};

export default StockManagement;
