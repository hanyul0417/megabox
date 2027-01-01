import { useState } from 'react';

import { useAttendanceSettingQuery, useSaveAttendanceSettingMutation } from '../api/queries';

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

const MAX_MINUTES = 60;

interface LateSettingDialogProps {
  current: number;
  onClose: () => void;
}

/** 열 때마다 새로 마운트해서 사용한다 */
const LateSettingDialog = ({ current, onClose }: LateSettingDialogProps) => {
  const [value, setValue] = useState(String(current));
  const saveMutation = useSaveAttendanceSettingMutation();
  const minutes = Number(value);
  const isValid = Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_MINUTES;
  const canSave = isValid && minutes !== current && !saveMutation.isPending;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>지각 기준</DialogTitle>
          <DialogDescription>
            스케줄 시작보다 몇 분 늦으면 지각으로 볼지 정합니다. 지난 달에도 똑같이 적용됩니다.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSave)
              saveMutation.mutate({ late_from_minutes: minutes }, { onSuccess: onClose });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="late-from-minutes">지각으로 보는 시간</Label>
            <div className="flex items-center gap-2 text-sm text-gray-700">
              <Input
                id="late-from-minutes"
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_MINUTES}
                className="w-24 tabular-nums"
                value={value}
                aria-invalid={!isValid}
                disabled={saveMutation.isPending}
                onChange={(e) => setValue(e.target.value)}
              />
              분부터
            </div>
            <p className={isValid ? 'text-xs text-gray-500' : 'text-xs font-semibold text-danger'}>
              {!isValid
                ? `1~${MAX_MINUTES} 사이의 숫자를 넣어 주세요.`
                : minutes === 1
                  ? '1분만 늦어도 지각으로 표시합니다.'
                  : `${minutes - 1}분까지는 지각으로 표시하지 않습니다.`}
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {saveMutation.isPending ? <Spinner className="size-4" /> : '저장'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

/** 현재 지각 기준을 보여주는 설정 버튼 */
const LateSetting = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { data, isError, refetch } = useAttendanceSettingQuery();

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={!data && !isError}
        onClick={() => (data ? setIsOpen(true) : void refetch())}
      >
        {data
          ? `지각 기준 ${data.late_from_minutes}분`
          : isError
            ? '지각 기준 다시 불러오기'
            : '지각 기준'}
      </Button>
      {isOpen && data && (
        <LateSettingDialog current={data.late_from_minutes} onClose={() => setIsOpen(false)} />
      )}
    </>
  );
};

export default LateSetting;
