import { format, getDay, parseISO } from 'date-fns';
import { useState } from 'react';

import { useAttendanceQuery, useBulkCreateAttendanceMutation } from '../api/queries';
import { formatDay, getFormError, getMonthDates, toForm, toRequest } from '../model/record';

import { EmployeeSelect, RecordFields, WorkSummary } from './RecordFields';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Spinner } from '@/shared/components/ui/spinner';
import { cn } from '@/shared/lib/utils';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const getWeekdayColor = (weekday: number) =>
  weekday === 0 ? 'text-red-600' : weekday === 6 ? 'text-blue-600' : 'text-gray-700';

interface BulkDialogProps {
  /** YYYY-MM */
  month: string;
  defaultUserId?: number;
  onClose: () => void;
}

/** 한 직원의 여러 날을 같은 시각으로 등록한다. 열 때마다 새로 마운트해서 사용한다 */
const BulkDialog = ({ month, defaultUserId, onClose }: BulkDialogProps) => {
  const [userId, setUserId] = useState(defaultUserId);
  const [form, setForm] = useState(() => toForm());
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const bulkMutation = useBulkCreateAttendanceMutation();
  const isPending = bulkMutation.isPending;

  // 서버는 같은 날 기록을 덮어쓰므로, 이미 기록이 있는 날은 고를 수 없게 한다
  const monthQuery = useAttendanceQuery(month);
  const isReady = monthQuery.isSuccess && !monthQuery.isFetching;
  const recorded = new Set(
    monthQuery.data?.filter(({ user_id }) => user_id === userId).map(({ work_date }) => work_date),
  );
  const dates = getMonthDates(month);
  const selected = dates.filter((date) => checked.has(date) && !recorded.has(date));

  const error =
    (!userId && '직원을 선택해 주세요.') ||
    getFormError(form) ||
    (selected.length === 0 && '등록할 날짜를 선택해 주세요.');
  const canSave = !error && isReady && !isPending;

  /** 모두 골라져 있으면 해제하고, 아니면 모두 고른다 */
  const toggle = (targets: string[]) => {
    const available = targets.filter((date) => !recorded.has(date));
    const isAllChecked = available.every((date) => checked.has(date));
    const next = new Set(checked);
    for (const date of available) {
      if (isAllChecked) next.delete(date);
      else next.add(date);
    }
    setChecked(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave || !userId) return;
    bulkMutation.mutate(
      { userId, dates: selected, data: toRequest(form) },
      // 일부만 등록했으면 남은 날짜를 다시 등록할 수 있게 창을 열어 둔다
      { onSuccess: ({ failed }) => failed === 0 && onClose() },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{format(parseISO(`${month}-01`), 'yyyy년 M월')} 일괄 등록</DialogTitle>
          <DialogDescription>
            고른 날짜에 모두 같은 시각으로 등록하고 급여를 다시 계산합니다.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <fieldset disabled={isPending} className="grid gap-5 sm:grid-cols-2">
            <div className="min-w-0 space-y-4">
              <EmployeeSelect userId={userId} onChange={setUserId} />
              <RecordFields form={form} onChange={setForm} />
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex h-5 items-center justify-between text-sm">
                <span className="font-medium">날짜 {selected.length}일 선택</span>
                {selected.length > 0 && (
                  <button
                    type="button"
                    className="cursor-pointer text-gray-600 hover:underline"
                    onClick={() => setChecked(new Set())}
                  >
                    선택 해제
                  </button>
                )}
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-sm tabular-nums">
                {WEEKDAYS.map((label, weekday) => (
                  <button
                    key={label}
                    type="button"
                    aria-label={`${label}요일 모두 선택`}
                    onClick={() =>
                      toggle(dates.filter((date) => getDay(parseISO(date)) === weekday))
                    }
                    className={cn(
                      'h-8 cursor-pointer rounded-md bg-gray-50 font-semibold hover:bg-gray-100',
                      getWeekdayColor(weekday),
                    )}
                  >
                    {label}
                  </button>
                ))}
                {dates.map((date, index) => {
                  const weekday = getDay(parseISO(date));
                  const isRecorded = recorded.has(date);
                  const isChecked = !isRecorded && checked.has(date);
                  return (
                    <button
                      key={date}
                      type="button"
                      aria-label={`${formatDay(date)}${isRecorded ? ' 기록 있음' : ''}`}
                      aria-pressed={isChecked}
                      disabled={isRecorded}
                      style={index === 0 ? { gridColumnStart: weekday + 1 } : undefined}
                      onClick={() => toggle([date])}
                      className={cn(
                        'flex h-11 flex-col items-center justify-center rounded-md border leading-tight',
                        isChecked
                          ? 'cursor-pointer border-mega bg-mega font-bold text-white'
                          : isRecorded
                            ? 'border-transparent bg-gray-100 text-gray-400'
                            : cn(
                                'cursor-pointer border-gray-200 hover:bg-mega-soft',
                                getWeekdayColor(weekday),
                              ),
                      )}
                    >
                      {index + 1}
                      {isRecorded && <span className="text-[11px]">있음</span>}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-gray-500">
                요일을 누르면 그 요일을 모두 고릅니다. 이미 기록이 있는 날은 고를 수 없습니다.
              </p>
            </div>
          </fieldset>

          <p className="rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-700">
            {monthQuery.isError ? (
              '이미 있는 기록인지 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.'
            ) : error ? (
              error
            ) : (
              <>
                하루 <WorkSummary form={form} />
              </>
            )}
          </p>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {isPending ? (
                <>
                  <Spinner className="size-4" />
                  등록 중
                </>
              ) : (
                `${selected.length}일 등록`
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default BulkDialog;
