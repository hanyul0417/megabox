import { useState } from 'react';

import { useSaveVendorMutation } from '../api/queries';

import type { VendorDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Spinner } from '@/shared/components/ui/spinner';

interface VendorDialogProps {
  /** 있으면 이름 변경 */
  vendor?: VendorDTO;
  onClose: () => void;
}

/** 열 때마다 새로 마운트해서 사용한다 */
const VendorDialog = ({ vendor, onClose }: VendorDialogProps) => {
  const [name, setName] = useState(vendor?.name ?? '');
  const saveMutation = useSaveVendorMutation();
  const canSave = name.trim() !== '' && !saveMutation.isPending;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{vendor ? '업체 이름 변경' : '업체 추가'}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSave) {
              saveMutation.mutate({ id: vendor?.id, name: name.trim() }, { onSuccess: onClose });
            }
          }}
        >
          <Input
            aria-label="업체명"
            placeholder="업체명을 입력하세요"
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {saveMutation.isPending ? <Spinner className="size-4" /> : vendor ? '변경' : '추가'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default VendorDialog;
