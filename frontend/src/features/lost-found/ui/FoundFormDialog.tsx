import { format } from 'date-fns';
import { useState } from 'react';

import { useCreateFoundItemMutation, useUpdateFoundItemMutation } from '../api/queries';

import Field from './Field';
import StaffSelect from './StaffSelect';

import type { FoundItemDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Spinner } from '@/shared/components/ui/spinner';
import { Textarea } from '@/shared/components/ui/textarea';

interface FoundFormDialogProps {
  /** 있으면 수정 */
  found?: FoundItemDTO;
  onClose: () => void;
}

/** 습득물 등록·수정. 등록하면 물건에 적을 접수번호를 크게 보여준다 */
const FoundFormDialog = ({ found, onClose }: FoundFormDialogProps) => {
  const today = format(new Date(), 'yyyy-MM-dd');
  const [foundDate, setFoundDate] = useState(found?.found_date ?? today);
  const [place, setPlace] = useState(found?.place ?? '');
  const [item, setItem] = useState(found?.item ?? '');
  const [finderId, setFinderId] = useState<number | null>(null);
  const createMutation = useCreateFoundItemMutation();
  const updateMutation = useUpdateFoundItemMutation();

  const isPending = createMutation.isPending || updateMutation.isPending;
  const canSave =
    !!foundDate && !!place.trim() && !!item.trim() && (!!found || finderId !== null) && !isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    const data = { found_date: foundDate, place, item, finder_id: finderId };
    if (found) updateMutation.mutate({ id: found.id, data }, { onSuccess: onClose });
    else createMutation.mutate(data);
  };

  if (createMutation.data) {
    return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>습득물을 등록했습니다</DialogTitle>
            <DialogDescription>아래 접수번호를 물건에 적어 주세요.</DialogDescription>
          </DialogHeader>
          <p className="rounded-xl bg-mega-secondary/10 py-8 text-center font-mono text-6xl font-bold tracking-[0.15em] text-mega">
            {createMutation.data.code}
          </p>
          <p className="break-anywhere text-center text-[15px] text-gray-700">
            {createMutation.data.item}
          </p>
          <Button size="lg" onClick={onClose}>
            적었습니다
          </Button>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{found ? `습득물 수정 (${found.code})` : '습득물 등록'}</DialogTitle>
          <DialogDescription>
            {found ? '접수번호는 바뀌지 않습니다.' : '등록하면 접수번호가 만들어집니다.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field id="found-item" label="습득물">
            <Textarea
              id="found-item"
              className="min-h-20"
              placeholder="예: 검정색 반지갑"
              maxLength={500}
              value={item}
              onChange={(e) => setItem(e.target.value)}
            />
          </Field>
          <Field id="found-place" label="장소">
            <Input
              id="found-place"
              placeholder="예: 3관 C열 7번"
              maxLength={100}
              value={place}
              onChange={(e) => setPlace(e.target.value)}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="found-date" label="습득일">
              <Input
                id="found-date"
                type="date"
                max={today}
                value={foundDate}
                onChange={(e) => setFoundDate(e.target.value)}
              />
            </Field>
            <Field id="found-finder" label="습득자">
              <StaffSelect
                id="found-finder"
                value={finderId}
                onChange={setFinderId}
                placeholder={found?.finder_name}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {isPending ? <Spinner className="size-4" /> : found ? '수정' : '등록'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default FoundFormDialog;
