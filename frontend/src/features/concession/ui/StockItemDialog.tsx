import { Trash2 } from 'lucide-react';
import { useState } from 'react';

import { useDeleteStockItemMutation, useSaveStockItemMutation } from '../api/queries';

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
import { Label } from '@/shared/components/ui/label';
import { Spinner } from '@/shared/components/ui/spinner';

interface StockItemDialogProps {
  /** 있으면 수정 */
  item?: { id: number; name: string; unit: string };
  onClose: () => void;
}

/** 열 때마다 새로 마운트해서 사용한다 */
const StockItemDialog = ({ item, onClose }: StockItemDialogProps) => {
  const [name, setName] = useState(item?.name ?? '');
  const [unit, setUnit] = useState(item?.unit ?? '개');
  const [isDeleting, setIsDeleting] = useState(false);
  const saveMutation = useSaveStockItemMutation();
  const deleteMutation = useDeleteStockItemMutation();
  const canSave = name.trim() !== '' && unit.trim() !== '' && !saveMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    saveMutation.mutate(
      { id: item?.id, data: { name: name.trim(), unit: unit.trim() } },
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
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{item ? '재고 품목 수정' : '재고 품목 추가'}</DialogTitle>
          <DialogDescription>상품을 팔 때 차감되는 재료나 물품입니다.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-[1fr_96px] gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="stock-item-name">품목명</Label>
              <Input
                id="stock-item-name"
                placeholder="예: 팝콘컵 L"
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stock-item-unit">단위</Label>
              <Input
                id="stock-item-unit"
                placeholder="개, kg"
                maxLength={20}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </div>
          </div>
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
