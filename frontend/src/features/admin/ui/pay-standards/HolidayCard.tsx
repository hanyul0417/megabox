import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import {
  useCreateHolidayMutation,
  useDeleteHolidayMutation,
  useSyncHolidaysMutation,
  useUpdateHolidayMutation,
} from '../../api/queries';
import { formatDay } from '../../model/payStandard';
import HolidayFormDialog from '../HolidayFormDialog';
import StandardCard from '../StandardCard';

import type { HolidayDTO } from '../../api/dto';
import type { HolidayFormValues } from '../../model/holiday.schema';

import { getErrorMessage } from '@/shared/api/error';
import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import { Spinner } from '@/shared/components/ui/spinner';

type OpenDialog = { type: 'create' } | { type: 'edit' | 'delete'; holiday: HolidayDTO };

interface HolidayCardProps {
  year: number;
  holidays: HolidayDTO[];
}

const HolidayCard = ({ year, holidays }: HolidayCardProps) => {
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const closeDialog = () => setDialog(null);
  const createMutation = useCreateHolidayMutation();
  const updateMutation = useUpdateHolidayMutation();
  const deleteMutation = useDeleteHolidayMutation();
  const syncMutation = useSyncHolidaysMutation();

  const onError = (error: Error) => toast.error(getErrorMessage(error));
  const done = (message: string) => ({
    onSuccess: () => {
      toast.success(message);
      closeDialog();
    },
    onError,
  });

  const handleSync = () =>
    syncMutation.mutate(year, {
      onSuccess: ({ saved }) =>
        toast.success(
          saved > 0 ? `공휴일 ${saved}개를 추가했습니다.` : '새로 추가할 공휴일이 없습니다.',
        ),
      onError,
    });

  const handleSubmit = (values: HolidayFormValues) => {
    if (dialog?.type === 'edit') {
      updateMutation.mutate(
        { id: dialog.holiday.id, data: { label: values.label } },
        done('공휴일을 수정했습니다.'),
      );
    } else {
      createMutation.mutate(values, done('공휴일을 추가했습니다.'));
    }
  };

  return (
    <StandardCard
      title={`공휴일 ${holidays.length}개`}
      actions={
        <>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSync}
            disabled={syncMutation.isPending}
          >
            {syncMutation.isPending ? <Spinner className="size-4" /> : <Download />}
            불러오기
          </Button>
          <Button variant="outline" size="sm" onClick={() => setDialog({ type: 'create' })}>
            <Plus />
            추가
          </Button>
        </>
      }
    >
      {holidays.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          아직 없습니다. 불러오기를 누르면 그 해 공휴일을 모두 가져옵니다.
        </p>
      ) : (
        <ul className="-my-2 gap-8 sm:columns-2">
          {holidays.map((holiday) => (
            <li
              key={holiday.id}
              className="flex h-10 break-inside-avoid items-center gap-3 text-sm"
            >
              <span className="w-20 shrink-0 text-gray-600 tabular-nums">
                {formatDay(holiday.date)}
              </span>
              <span className="min-w-0 truncate font-semibold text-gray-900" title={holiday.label}>
                {holiday.label}
              </span>
              <span className="ml-auto flex shrink-0">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`${holiday.label} 수정`}
                  onClick={() => setDialog({ type: 'edit', holiday })}
                >
                  <Pencil className="size-4 text-gray-400" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`${holiday.label} 삭제`}
                  onClick={() => setDialog({ type: 'delete', holiday })}
                >
                  <Trash2 className="size-4 text-gray-400" />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {(dialog?.type === 'create' || dialog?.type === 'edit') && (
        <HolidayFormDialog
          open
          title={dialog.type === 'edit' ? '공휴일 이름 수정' : '공휴일 추가'}
          defaultValues={dialog.type === 'edit' ? dialog.holiday : undefined}
          readonlyDate={dialog.type === 'edit'}
          isPending={createMutation.isPending || updateMutation.isPending}
          onSubmit={handleSubmit}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          open
          title="공휴일을 삭제할까요?"
          description={`${formatDay(dialog.holiday.date)} ${dialog.holiday.label}`}
          confirmLabel="삭제"
          variant="destructive"
          isPending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(dialog.holiday.id, done('공휴일을 삭제했습니다.'))}
          onCancel={closeDialog}
        />
      )}
    </StandardCard>
  );
};

export default HolidayCard;
