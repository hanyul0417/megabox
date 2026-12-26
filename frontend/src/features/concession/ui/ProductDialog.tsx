import { Plus, X } from 'lucide-react';
import { useState } from 'react';

import { useSaveProductMutation, useStockItemsQuery } from '../api/queries';
import { parseNumberText, QUANTITY_DECIMALS } from '../model/number';

import ItemSelect from './ItemSelect';
import NumberInput from './NumberInput';

import type { ProductDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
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

interface Line {
  key: number;
  itemId: number | null;
  quantity: string;
}

interface ProductDialogProps {
  /** 있으면 수정 */
  product?: ProductDTO;
  onClose: () => void;
}

/** 열 때마다 새로 마운트해서 사용한다 */
const ProductDialog = ({ product, onClose }: ProductDialogProps) => {
  const [code, setCode] = useState(product?.code ?? '');
  const [name, setName] = useState(product?.name ?? '');
  const [lines, setLines] = useState<Line[]>(
    product?.components.length
      ? product.components.map((component, key) => ({
          key,
          itemId: component.item_id,
          quantity: String(component.quantity),
        }))
      : [{ key: 0, itemId: null, quantity: '1' }],
  );
  const [applyToPast, setApplyToPast] = useState(false);
  const { data: items = [], isSuccess } = useStockItemsQuery();
  const saveMutation = useSaveProductMutation();

  // 품목을 고르지 않은 줄은 저장할 때 무시한다
  const filled = lines.filter((line) => line.itemId !== null);
  const canSave =
    code.trim() !== '' &&
    name.trim() !== '' &&
    filled.every((line) => (parseNumberText(line.quantity) ?? 0) > 0) &&
    !saveMutation.isPending;

  const updateLine = (key: number, patch: Partial<Line>) =>
    setLines((prev) => prev.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    saveMutation.mutate(
      {
        id: product?.id,
        data: {
          code: code.trim(),
          name: name.trim(),
          components: filled.map((line) => ({
            item_id: line.itemId!,
            quantity: Number(line.quantity),
          })),
          apply_to_past: applyToPast,
        },
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{product ? '상품 수정' : '상품 추가'}</DialogTitle>
          <DialogDescription>
            상품 1개를 팔 때 재고에서 빠질 품목과 수량을 구성에 넣어 주세요.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
            <div className="space-y-1.5">
              <Label htmlFor="product-code">상품코드</Label>
              <Input
                id="product-code"
                maxLength={50}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoFocus={!product}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="product-name">메뉴명</Label>
              <Input
                id="product-name"
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-sm font-medium">구성</legend>
            {isSuccess && items.length === 0 ? (
              <p className="rounded-xl bg-warning-bg p-3 text-sm text-gray-800">
                재고 품목이 없습니다. 재고 메뉴에서 품목을 먼저 추가해 주세요.
              </p>
            ) : (
              <>
                {lines.map((line) => (
                  <div key={line.key} className="flex items-center gap-2">
                    <ItemSelect
                      className="flex-1"
                      items={items}
                      value={line.itemId}
                      excludedIds={lines.map(({ itemId }) => itemId)}
                      onChange={(item) => updateLine(line.key, { itemId: item.id })}
                    />
                    <NumberInput
                      aria-label="차감 수량"
                      className="w-24"
                      decimals={QUANTITY_DECIMALS}
                      value={line.quantity}
                      onChange={(quantity) => updateLine(line.key, { quantity })}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-gray-400"
                      aria-label="구성에서 빼기"
                      onClick={() => setLines((prev) => prev.filter(({ key }) => key !== line.key))}
                    >
                      <X className="size-4" />
                    </Button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setLines((prev) => [
                      ...prev,
                      { key: (prev.at(-1)?.key ?? 0) + 1, itemId: null, quantity: '1' },
                    ])
                  }
                >
                  <Plus className="size-4" />
                  품목 추가
                </Button>
              </>
            )}
          </fieldset>

          {product && product.components.length > 0 && (
            <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-gray-50 p-3 text-sm text-gray-700">
              <Checkbox
                className="mt-0.5 bg-white"
                checked={applyToPast}
                onCheckedChange={(checked) => setApplyToPast(checked === true)}
              />
              <span>
                지난달 재고도 이 구성으로 다시 계산
                <span className="mt-0.5 block text-xs text-gray-500">
                  체크하지 않으면 바꾼 구성은 이번 달 판매부터 적용됩니다.
                </span>
              </span>
            </label>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {saveMutation.isPending ? <Spinner className="size-4" /> : product ? '수정' : '추가'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ProductDialog;
