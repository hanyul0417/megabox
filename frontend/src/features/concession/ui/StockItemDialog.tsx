import { Trash2 } from 'lucide-react';
import { useState } from 'react';

import {
  useDeleteStockItemMutation,
  useSaveStockItemMutation,
  useVendorsQuery,
} from '../api/queries';
import { toText } from '../model/boxLine';
import { parseNumberText, QUANTITY_DECIMALS } from '../model/number';

import NumberInput from './NumberInput';
import ProductLinks, { type ProductLink } from './ProductLinks';
import VendorSelect from './VendorSelect';

import type { StockItemDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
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
import { Label } from '@/shared/components/ui/label';
import { Spinner } from '@/shared/components/ui/spinner';

interface StockItemDialogProps {
  /** 있으면 수정 */
  item?: StockItemDTO;
  /** 새 품목을 넣을 업체 */
  defaultVendorId: number | null;
  onClose: () => void;
}

/** 열 때마다 새로 마운트해서 사용한다 */
const StockItemDialog = ({ item, defaultVendorId, onClose }: StockItemDialogProps) => {
  const [vendorId, setVendorId] = useState(item?.vendor_id ?? defaultVendorId);
  const [name, setName] = useState(item?.name ?? '');
  const [unit, setUnit] = useState(item?.unit ?? 'EA');
  const [capacity, setCapacity] = useState(item?.capacity ?? '');
  const [packSize, setPackSize] = useState(String(item?.pack_size ?? 1));
  const [minQuantity, setMinQuantity] = useState(toText(item?.min_quantity));
  const [links, setLinks] = useState<ProductLink[]>(
    (item?.products ?? []).map(({ product_id, code, name, quantity }) => ({
      productId: product_id,
      code,
      name,
      quantity: String(quantity),
    })),
  );
  const [applyToPast, setApplyToPast] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { data: vendors = [] } = useVendorsQuery();
  const saveMutation = useSaveStockItemMutation();
  const deleteMutation = useDeleteStockItemMutation();

  const canSave =
    vendorId !== null &&
    name.trim() !== '' &&
    unit.trim() !== '' &&
    (parseNumberText(packSize) ?? 0) > 0 &&
    links.every((link) => (parseNumberText(link.quantity) ?? 0) > 0) &&
    !saveMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave || vendorId === null) return;
    saveMutation.mutate(
      {
        id: item?.id,
        data: {
          vendor_id: vendorId,
          name: name.trim(),
          unit: unit.trim(),
          capacity: capacity.trim(),
          pack_size: Number(packSize),
          // 0 도 추천하지 않는다는 뜻으로 본다
          min_quantity: parseNumberText(minQuantity) || null,
          products: links.map(({ productId, quantity }) => ({
            product_id: productId,
            quantity: Number(quantity),
          })),
          apply_to_past: applyToPast,
        },
      },
      { onSuccess: onClose },
    );
  };

  if (item && isDeleting) {
    return (
      <ConfirmDialog
        open
        title="재고 품목을 삭제하시겠습니까?"
        description={`'${item.name}' 품목이 이번 달 재고표부터 빠집니다. 지난달까지의 기록은 남습니다.`}
        confirmLabel="삭제"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate(item.id, { onSuccess: onClose })}
        onCancel={() => setIsDeleting(false)}
      />
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{item ? '재고 품목 수정' : '재고 품목 추가'}</DialogTitle>
          <DialogDescription>
            박스당 수량을 적어 두면 입고할 때 박스 수만 넣어도 낱개로 환산됩니다. 재고가 최소
            수량(낱개)보다 적어지면 발주 메뉴에서 추천합니다.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <div className="space-y-1.5">
              <Label htmlFor="stock-item-vendor">업체</Label>
              <VendorSelect
                id="stock-item-vendor"
                className="w-full"
                vendors={vendors}
                value={vendorId}
                onChange={setVendorId}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stock-item-name">품목명</Label>
              <Input
                id="stock-item-name"
                placeholder="예: 팝콘컵 L"
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="stock-item-unit">단위</Label>
              <Input
                id="stock-item-unit"
                placeholder="EA, L"
                maxLength={20}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stock-item-capacity">
                용량 <span className="text-xs leading-none font-normal text-gray-500">(선택)</span>
              </Label>
              <Input
                id="stock-item-capacity"
                placeholder="500ml, 5L"
                maxLength={50}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stock-item-pack">박스당 수량</Label>
              <NumberInput
                id="stock-item-pack"
                decimals={QUANTITY_DECIMALS}
                value={packSize}
                onChange={setPackSize}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stock-item-min">
                최소 수량{' '}
                <span className="text-xs leading-none font-normal text-gray-500">(선택)</span>
              </Label>
              <NumberInput
                id="stock-item-min"
                decimals={QUANTITY_DECIMALS}
                value={minQuantity}
                onChange={setMinQuantity}
              />
            </div>
          </div>

          <ProductLinks links={links} onChange={setLinks} />

          {item && item.products.length > 0 && (
            <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-gray-50 p-3 text-sm text-gray-700">
              <Checkbox
                className="mt-0.5 bg-white"
                checked={applyToPast}
                onCheckedChange={(checked) => setApplyToPast(checked === true)}
              />
              <span>
                지난달 재고도 이 연결로 다시 계산
                <span className="mt-0.5 block text-xs text-gray-500">
                  체크하지 않으면 바꾼 연결은 이번 달 판매부터 적용됩니다.
                </span>
              </span>
            </label>
          )}

          <DialogFooter>
            {item && (
              <Button
                type="button"
                variant="ghost"
                className="text-red-500 hover:bg-red-50 hover:text-red-600 sm:mr-auto"
                onClick={() => setIsDeleting(true)}
              >
                <Trash2 className="size-4" />
                삭제
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {saveMutation.isPending ? <Spinner className="size-4" /> : item ? '수정' : '추가'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default StockItemDialog;
