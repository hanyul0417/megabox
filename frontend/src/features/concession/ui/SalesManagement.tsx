import { TriangleAlert, X } from 'lucide-react';
import { useState } from 'react';

import {
  useDownloadSalesTemplateMutation,
  useSalesQuery,
  useSetSaleMutation,
  useUploadSalesMutation,
} from '../api/queries';
import { formatNumber } from '../model/number';

import NumberCell from './NumberCell';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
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
import { useMonthParam } from '@/shared/lib/useMonthParam';

const SalesManagement = () => {
  const [month, setMonth] = useMonthParam();
  const [search, setSearch] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [unknownCodes, setUnknownCodes] = useState<string[]>([]);
  const salesQuery = useSalesQuery(month);
  const saleMutation = useSetSaleMutation();
  const uploadMutation = useUploadSalesMutation();
  const templateMutation = useDownloadSalesTemplateMutation();

  const keyword = search.trim().toLowerCase();
  const sales = (salesQuery.data ?? []).filter((sale) =>
    `${sale.code} ${sale.name}`.toLowerCase().includes(keyword),
  );
  const monthLabel = `${month.slice(0, 4)}년 ${Number(month.slice(5))}월`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthNav
          month={month}
          onChange={(next) => {
            setUnknownCodes([]);
            setMonth(next);
          }}
        />
        <div className="flex w-full flex-wrap gap-2 *:[button]:flex-1 sm:w-auto sm:*:[button]:flex-none">
          <SearchBox label="상품코드, 메뉴명 검색" value={search} onChange={setSearch} />
          <ExcelButtons
            onDownloadTemplate={() => templateMutation.mutate(month)}
            isDownloading={templateMutation.isPending}
            onSelectFile={setFile}
            isUploading={uploadMutation.isPending}
          />
        </div>
      </div>

      {unknownCodes.length > 0 && (
        <div className="flex items-start gap-2 rounded-xl bg-warning-bg p-3 text-sm text-gray-800">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
          <p className="break-anywhere max-h-32 min-w-0 flex-1 overflow-y-auto">
            등록되지 않은 상품코드 {unknownCodes.length}개는 저장하지 않았습니다. 상품 메뉴에 등록한
            뒤 다시 올려 주세요: {unknownCodes.join(', ')}
          </p>
          <Button
            variant="ghost"
            size="icon-sm"
            className="-m-1.5"
            aria-label="안내 닫기"
            onClick={() => setUnknownCodes([])}
          >
            <X className="size-4" />
          </Button>
        </div>
      )}

      <QueryState query={salesQuery}>
        {sales.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {keyword ? '검색 결과가 없습니다.' : '상품 메뉴에서 상품을 먼저 등록해 주세요.'}
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>상품코드</TableHead>
                  <TableHead>메뉴명</TableHead>
                  <TableHead className="pr-4 text-right">판매수량</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.map((sale) => (
                  <TableRow key={`${month}-${sale.product_id}`}>
                    <TableCell className="py-1.5 text-gray-600 tabular-nums">{sale.code}</TableCell>
                    <TableCell className="py-1.5 whitespace-normal">
                      <span className="font-semibold text-gray-900">{sale.name}</span>
                      {!sale.has_recipe && (
                        <span className="ml-2 text-xs whitespace-nowrap text-warning">
                          구성 없음
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="py-1.5 pr-4 text-right">
                      <NumberCell
                        label={`${sale.name} 판매수량`}
                        column="sale"
                        decimals={0}
                        value={sale.quantity || null}
                        autoValue={0}
                        onSave={(quantity) =>
                          saleMutation.mutateAsync({
                            month,
                            productId: sale.product_id,
                            quantity: quantity ?? 0,
                          })
                        }
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={2} className="font-bold">
                    합계
                  </TableCell>
                  <TableCell className="pr-6 text-right font-bold text-mega tabular-nums">
                    {formatNumber(sales.reduce((total, { quantity }) => total + quantity, 0))}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        )}
      </QueryState>

      {file && (
        <ConfirmDialog
          open
          title={`${monthLabel} 판매수량을 올리시겠습니까?`}
          description={`${file.name} 파일에 있는 상품의 ${monthLabel} 판매수량을 엑셀 값으로 바꿉니다. 기존 수량에 더해지지 않으니 한 달 전체 수량을 올려 주세요.`}
          confirmLabel="올리기"
          isPending={uploadMutation.isPending}
          onConfirm={() =>
            uploadMutation.mutate(
              { month, file },
              {
                onSuccess: ({ unknown_codes }) => setUnknownCodes(unknown_codes),
                onSettled: () => setFile(null),
              },
            )
          }
          onCancel={() => setFile(null)}
        />
      )}
    </div>
  );
};

export default SalesManagement;
