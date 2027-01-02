import { Pencil, Wand2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import {
  useAutoPayDatesMutation,
  useCreatePayDateMutation,
  useDeletePayDateMutation,
  useUpdatePayDateMutation,
} from '../../api/queries';
import { formatDay, MONTHS } from '../../model/payStandard';

import StandardCard from './StandardCard';

import type { PayDateResponseDTO } from '../../api/dto';

import { getErrorMessage } from '@/shared/api/error';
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
import { Label } from '@/shared/components/ui/label';
import { Spinner } from '@/shared/components/ui/spinner';
import { getPayDateForMonth, PAY_DAY } from '@/shared/lib/date';

const onError = (error: Error) => toast.error(getErrorMessage(error));

interface EditDialogProps {
  year: number;
  month: number;
  current?: string;
  onClose: () => void;
}

/** 열 때마다 새로 마운트해서 사용한다 */
const EditDialog = ({ year, month, current, onClose }: EditDialogProps) => {
  const [date, setDate] = useState(current ?? getPayDateForMonth(year, month));
  const createMutation = useCreatePayDateMutation();
  const updateMutation = useUpdatePayDateMutation();
  const deleteMutation = useDeletePayDateMutation();
  const isPending =
    createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

  const done = (message: string) => ({
    onSuccess: () => {
      toast.success(message);
      onClose();
    },
    onError,
  });

  const handleSave = () => {
    const options = done(`${month}월 급여 지급일을 저장했습니다.`);
    if (current) updateMutation.mutate({ year, month, data: { pay_date: date } }, options);
    else createMutation.mutate({ year, month, pay_date: date }, options);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {year}년 {month}월 급여 지급일
          </DialogTitle>
          <DialogDescription>급여명세서에 표시되는 날짜입니다.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (date && !isPending) handleSave();
          }}
        >
          <Input
            type="date"
            aria-label="지급일"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <DialogFooter>
            {current && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive sm:mr-auto"
                disabled={isPending}
                onClick={() =>
                  deleteMutation.mutate({ year, month }, done(`${month}월 지급일을 삭제했습니다.`))
                }
              >
                삭제
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              취소
            </Button>
            <Button type="submit" disabled={!date || isPending}>
              {isPending ? <Spinner className="size-4" /> : '저장'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

/** 열 때마다 새로 마운트해서 사용한다 */
const AutoDialog = ({ year, onClose }: { year: number; onClose: () => void }) => {
  const [day, setDay] = useState(String(PAY_DAY));
  const autoMutation = useAutoPayDatesMutation();
  const paymentDay = Number(day);
  const canSubmit =
    Number.isInteger(paymentDay) && paymentDay >= 1 && paymentDay <= 31 && !autoMutation.isPending;

  const handleSubmit = () =>
    autoMutation.mutate(
      { year, months: MONTHS, paymentDay },
      {
        onSuccess: () => {
          toast.success(`${year}년 급여 지급일을 모두 계산했습니다.`);
          onClose();
        },
        onError,
      },
    );

  return (
    <Dialog open onOpenChange={(open) => !open && !autoMutation.isPending && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{year}년 지급일 자동 계산</DialogTitle>
          <DialogDescription>
            다음 달 지급일이 주말이나 공휴일이면 바로 앞 평일로 정합니다. 직접 고친 날짜도 바뀝니다.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) handleSubmit();
          }}
        >
          <div className="flex items-center gap-2">
            <Label htmlFor="payment-day">다음 달</Label>
            <Input
              id="payment-day"
              type="number"
              min={1}
              max={31}
              className="w-20 text-center"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
            <span className="text-sm">일 지급</span>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={autoMutation.isPending}
            >
              취소
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {autoMutation.isPending ? <Spinner className="size-4" /> : '계산'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

interface PayDateCardProps {
  year: number;
  payDates: PayDateResponseDTO[];
}

const PayDateCard = ({ year, payDates }: PayDateCardProps) => {
  /** 고치는 달. 'auto' 면 전체 자동 계산 */
  const [dialog, setDialog] = useState<number | 'auto' | null>(null);
  const findDate = (month: number) => payDates.find((item) => item.month === month)?.pay_date;

  return (
    <StandardCard
      title="급여 지급일"
      actions={
        <Button variant="outline" size="sm" onClick={() => setDialog('auto')}>
          <Wand2 />
          자동 계산
        </Button>
      }
    >
      <ul className="-my-2">
        {MONTHS.map((month) => {
          const date = findDate(month);
          return (
            <li key={month}>
              <button
                type="button"
                aria-label={`${month}월 급여 지급일 수정`}
                onClick={() => setDialog(month)}
                className="-mx-2 flex h-10 w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 text-sm hover:bg-gray-50"
              >
                <span className="text-gray-600">{month}월 급여</span>
                <span className="ml-auto font-semibold text-gray-900 tabular-nums">
                  {date ? (
                    formatDay(date)
                  ) : (
                    <span className="font-normal text-gray-400">미설정</span>
                  )}
                </span>
                <Pencil className="size-4 text-gray-400" />
              </button>
            </li>
          );
        })}
      </ul>

      {dialog === 'auto' && <AutoDialog year={year} onClose={() => setDialog(null)} />}
      {typeof dialog === 'number' && (
        <EditDialog
          year={year}
          month={dialog}
          current={findDate(dialog)}
          onClose={() => setDialog(null)}
        />
      )}
    </StandardCard>
  );
};

export default PayDateCard;
