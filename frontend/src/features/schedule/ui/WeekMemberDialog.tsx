import { useState } from 'react';

import { useSetWeekMembersMutation } from '../api/queries';

import type { ScheduleUserOption } from '../model/type';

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
import SearchBox from '@/shared/components/ui/SearchBox';
import { Spinner } from '@/shared/components/ui/spinner';
import { cn } from '@/shared/lib/utils';

interface WeekMemberDialogProps {
  year: number;
  week: number;
  employees: ScheduleUserOption[];
  /** 지금 지정되어 있는 직원 */
  memberIds: number[];
  /** 이미 근무가 있어 근무표에서 뺄 수 없는 직원 */
  scheduledIds: number[];
  onClose: () => void;
}

/** 그 주 근무표에 나열할 직원을 고른다. 열 때마다 새로 마운트해서 사용한다 */
const WeekMemberDialog = ({
  year,
  week,
  employees,
  memberIds,
  scheduledIds,
  onClose,
}: WeekMemberDialogProps) => {
  const [picked, setPicked] = useState(memberIds);
  const [search, setSearch] = useState('');
  const { mutate, isPending } = useSetWeekMembersMutation(year, week);

  const selectedIds = employees
    .map(({ id }) => id)
    .filter((id) => picked.includes(id) || scheduledIds.includes(id));
  const visible = employees.filter(({ name }) => name.includes(search.trim()));

  const toggle = (id: number) =>
    setPicked((prev) => (prev.includes(id) ? prev.filter((other) => other !== id) : [...prev, id]));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>근무 명단</DialogTitle>
          <DialogDescription>
            {year}년 {week}주차 근무표 왼쪽에 나열할 직원을 고르세요. 이미 근무가 있는 직원은 뺄 수
            없습니다.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 *:sm:w-full">
          <SearchBox label="이름 검색" value={search} onChange={setSearch} />
          <div className="max-h-[45dvh] overflow-y-auto overscroll-contain rounded-lg border border-gray-200 py-1">
            {visible.length === 0 && (
              <p className="py-8 text-center text-sm text-gray-500">검색 결과가 없습니다.</p>
            )}
            {visible.map(({ id, name, position }) => {
              const isScheduled = scheduledIds.includes(id);
              return (
                <label
                  key={id}
                  className={cn(
                    'relative flex items-center gap-2.5 px-3 py-2.5 text-sm text-gray-900',
                    !isScheduled && 'cursor-pointer hover:bg-gray-50',
                  )}
                >
                  <Checkbox
                    checked={selectedIds.includes(id)}
                    disabled={isScheduled || isPending}
                    onCheckedChange={() => toggle(id)}
                  />
                  <span className="min-w-0 truncate font-medium">{name}</span>
                  <span className="text-xs text-gray-500">{position}</span>
                  {isScheduled && <span className="ml-auto text-xs text-gray-500">근무 있음</span>}
                </label>
              );
            })}
          </div>
        </div>

        <DialogFooter className="items-center">
          <span className="text-sm text-gray-600 tabular-nums sm:mr-auto">
            {selectedIds.length}명 선택
          </span>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            취소
          </Button>
          <Button onClick={() => mutate(selectedIds, { onSuccess: onClose })} disabled={isPending}>
            {isPending ? <Spinner className="size-4" /> : '저장'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default WeekMemberDialog;
