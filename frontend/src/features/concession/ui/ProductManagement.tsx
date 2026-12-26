import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import {
  useDeleteProductMutation,
  useDownloadProductTemplateMutation,
  useProductsQuery,
  useUploadProductsMutation,
} from '../api/queries';
import { formatNumber } from '../model/number';

import ProductDialog from './ProductDialog';

import type { ProductDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import ExcelButtons from '@/shared/components/ui/ExcelButtons';
import QueryState from '@/shared/components/ui/QueryState';
import SearchBox from '@/shared/components/ui/SearchBox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';

type OpenDialog = { type: 'create' } | { type: 'edit' | 'delete'; product: ProductDTO };

const ProductManagement = () => {
  const [search, setSearch] = useState('');
  const [onlyEmpty, setOnlyEmpty] = useState(false);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const productsQuery = useProductsQuery();
  const deleteMutation = useDeleteProductMutation();
  const uploadMutation = useUploadProductsMutation();
  const templateMutation = useDownloadProductTemplateMutation();
  const closeDialog = () => setDialog(null);

  const allProducts = productsQuery.data ?? [];
  const emptyCount = allProducts.filter(({ components }) => components.length === 0).length;
  const keyword = search.trim().toLowerCase();
  const products = allProducts.filter(
    (product) =>
      `${product.code} ${product.name}`.toLowerCase().includes(keyword) &&
      (!onlyEmpty || product.components.length === 0),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
          <Checkbox
            checked={onlyEmpty}
            onCheckedChange={(checked) => setOnlyEmpty(checked === true)}
          />
          구성 없는 상품만 보기 ({emptyCount})
        </label>
        <div className="flex w-full flex-wrap gap-2 *:[button]:flex-1 sm:w-auto sm:*:[button]:flex-none">
          <SearchBox label="상품코드, 메뉴명 검색" value={search} onChange={setSearch} />
          <ExcelButtons
            onDownloadTemplate={() => templateMutation.mutate()}
            isDownloading={templateMutation.isPending}
            onSelectFile={(file) => uploadMutation.mutate(file)}
            isUploading={uploadMutation.isPending}
          />
          <Button onClick={() => setDialog({ type: 'create' })}>
            <Plus className="size-4" />
            상품 추가
          </Button>
        </div>
      </div>

      <QueryState query={productsQuery}>
        {products.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {allProducts.length > 0
              ? '조건에 맞는 상품이 없습니다.'
              : '등록된 상품이 없습니다. 엑셀 양식에 상품코드와 메뉴명을 채워 한 번에 올릴 수 있습니다.'}
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>상품코드</TableHead>
                  <TableHead>메뉴명</TableHead>
                  <TableHead>구성</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell className="py-1.5 text-gray-600 tabular-nums">
                      {product.code}
                    </TableCell>
                    <TableCell className="min-w-28 py-1.5 font-semibold whitespace-normal text-gray-900">
                      {product.name}
                    </TableCell>
                    <TableCell className="min-w-40 py-1.5 whitespace-normal text-gray-600">
                      {product.components.length === 0 ? (
                        <span className="text-warning">구성 없음</span>
                      ) : (
                        product.components
                          .map(
                            ({ name, quantity, unit }) =>
                              `${name} ${formatNumber(quantity)}${unit}`,
                          )
                          .join(' + ')
                      )}
                    </TableCell>
                    <TableCell className="py-1.5 text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`${product.name} 수정`}
                        onClick={() => setDialog({ type: 'edit', product })}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-gray-400 hover:bg-red-50 hover:text-red-500"
                        aria-label={`${product.name} 삭제`}
                        onClick={() => setDialog({ type: 'delete', product })}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </QueryState>

      {(dialog?.type === 'create' || dialog?.type === 'edit') && (
        <ProductDialog
          product={dialog.type === 'edit' ? dialog.product : undefined}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          open
          title="상품을 삭제하시겠습니까?"
          description={`'${dialog.product.name}' 상품이 목록에서 빠집니다. 이미 판매한 수량은 재고 계산에 남습니다.`}
          confirmLabel="삭제"
          variant="destructive"
          isPending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(dialog.product.id, { onSuccess: closeDialog })}
          onCancel={closeDialog}
        />
      )}
    </div>
  );
};

export default ProductManagement;
