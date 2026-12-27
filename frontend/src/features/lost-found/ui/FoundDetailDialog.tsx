import { useState } from 'react';

import {
  useCancelReturnMutation,
  useDeleteFoundItemMutation,
  useReturnFoundItemMutation,
} from '../api/queries';
import { formatDateTime, formatPhone } from '../model/format';

import DetailList from './DetailList';
import Field from './Field';
import StaffSelect from './StaffSelect';

import type { FoundItemDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Spinner } from '@/shared/components/ui/spinner';

interface FoundDetailDialogProps {
  found: FoundItemDTO;
  onEdit: () => void;
  onClose: () => void;
}

/** 습득물 내용 + 고객이 찾으러 왔을 때 처리 */
const FoundDetailDialog = ({ found, onEdit, onClose }: FoundDetailDialogProps) => {
  const [handlerId, setHandlerId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const returnMutation = useReturnFoundItemMutation();
  const cancelMutation = useCancelReturnMutation();
  const deleteMutation = useDeleteFoundItemMutation();

  const handleReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (handlerId === null || returnMutation.isPending) return;
    returnMutation.mutate(
      {
        id: found.id,
        data: { handler_id: handlerId, receiver_name: name, receiver_phone: phone },
      },
      { onSuccess: onClose },
    );
  };

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-mono text-3xl tracking-[0.12em] text-mega">
              {found.code}
            </DialogTitle>
            <DialogDescription>
              {found.returned_at ? '고객이 찾아간 물건입니다.' : '보관 중인 물건입니다.'}
            </DialogDescription>
          </DialogHeader>

          <DetailList
            rows={[
              ['습득물', found.item],
              ['장소', found.place],
              ['습득일', formatDateTime(found.found_date)],
              ['습득자', found.finder_name],
              ...(found.returned_at
                ? ([
                    ['찾아간 시각', formatDateTime(found.returned_at)],
                    ['고객명', found.receiver_name],
                    ['연락처', found.receiver_phone],
                    ['전달한 직원', found.handler_name],
                  ] as const)
                : []),
            ]}
          />

          {found.returned_at === null && (
            <form
              onSubmit={handleReturn}
              className="space-y-4 rounded-xl border border-gray-200 p-4"
            >
              <h3 className="text-base font-bold text-gray-900">고객이 찾으러 왔을 때</h3>
              <Field id="return-handler" label="전달한 직원">
                <StaffSelect id="return-handler" value={handlerId} onChange={setHandlerId} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="return-name" label="고객명" optional>
                  <Input
                    id="return-name"
                    autoComplete="off"
                    maxLength={50}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </Field>
                <Field id="return-phone" label="연락처" optional>
                  <Input
                    id="return-phone"
                    type="tel"
                    autoComplete="off"
                    maxLength={30}
                    value={phone}
                    onChange={(e) => setPhone(formatPhone(e.target.value))}
                  />
                </Field>
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={handlerId === null || returnMutation.isPending}
              >
                {returnMutation.isPending ? <Spinner className="size-4" /> : '전달 완료'}
              </Button>
            </form>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="ghost"
              className="text-danger hover:bg-danger-bg hover:text-danger"
              onClick={() => setIsDeleting(true)}
            >
              삭제
            </Button>
            {found.returned_at !== null && (
              <Button
                variant="outline"
                disabled={cancelMutation.isPending}
                onClick={() => cancelMutation.mutate(found.id, { onSuccess: onClose })}
              >
                전달 취소
              </Button>
            )}
            <Button variant="outline" onClick={onEdit}>
              수정
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={isDeleting}
        title="습득물을 삭제하시겠습니까?"
        description={`접수번호 ${found.code}의 기록이 삭제되며 되돌릴 수 없습니다.`}
        confirmLabel="삭제"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate(found.id, { onSuccess: onClose })}
        onCancel={() => setIsDeleting(false)}
      />
    </>
  );
};

export default FoundDetailDialog;
