import { useState } from 'react';

import { useAttendanceQuery, useEmployeesQuery, useSaveAttendanceMutation } from '../api/queries';
import {
  formatDay,
  formatMinutes,
  getFormError,
  getWorkMinutes,
  isNextDayCheckOut,
  toForm,
  toRequest,
} from '../model/record';

import type { AttendanceRecordDTO } from '../api/dto';
import type { AttendanceForm } from '../model/record';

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { Spinner } from '@/shared/components/ui/spinner';
import { Textarea } from '@/shared/components/ui/textarea';

const TIME_FIELDS = [
  { key: 'check_in', label: '출근' },
  { key: 'check_out', label: '퇴근' },
  { key: 'break_start', label: '휴식 시작' },
  { key: 'break_end', label: '휴식 종료' },
] as const;

interface RecordDialogProps {
  /** 있으면 수정 */
  record?: AttendanceRecordDTO;
  /** 추가할 때 미리 골라 둘 직원과 날짜 */
  defaultUserId?: number;
  defaultDate?: string;
  /** 추가하려는 날에 이미 기록이 있을 때 그 기록을 연다 */
  onEditExisting: (record: AttendanceRecordDTO) => void;
  onClose: () => void;
}

/** 열 때마다 새로 마운트해서 사용한다 */
const RecordDialog = ({
  record,
  defaultUserId,
  defaultDate = '',
  onEditExisting,
  onClose,
}: RecordDialogProps) => {
  const [userId, setUserId] = useState(record?.user_id ?? defaultUserId);
  const [workDate, setWorkDate] = useState(record?.work_date ?? defaultDate);
  const [form, setForm] = useState(() => toForm(record));
  const saveMutation = useSaveAttendanceMutation();
  const employees = [...(useEmployeesQuery().data ?? [])].sort((a, b) =>
    a.name.localeCompare(b.name, 'ko'),
  );

  // 서버는 같은 날 기록을 덮어쓰므로, 추가하기 전에 그 달의 기록을 확인한다
  const monthQuery = useAttendanceQuery(record ? '' : workDate.slice(0, 7));
  const existing = record
    ? undefined
    : monthQuery.data?.find((item) => item.user_id === userId && item.work_date === workDate);
  const isChecked = !!record || (monthQuery.isSuccess && !monthQuery.isFetching);

  const error =
    (!userId && '직원을 선택해 주세요.') ||
    (!workDate && '날짜를 선택해 주세요.') ||
    getFormError(form);
  const canSave = !error && !existing && isChecked && !saveMutation.isPending;
  const minutes = getWorkMinutes(form);

  const setField = (key: keyof AttendanceForm, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave || !userId) return;
    saveMutation.mutate(
      { userId, workDate, isNew: !record, data: toRequest(form, record) },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {record
              ? `${record.user_name ?? '이름 없음'} · ${formatDay(record.work_date)}`
              : '근태 기록 추가'}
          </DialogTitle>
          <DialogDescription>저장하면 그 달 급여도 다시 계산됩니다.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {!record && (
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="attendance-user">직원</Label>
                <Select
                  value={userId ? String(userId) : ''}
                  onValueChange={(value) => setUserId(Number(value))}
                >
                  <SelectTrigger id="attendance-user" className="w-full">
                    <SelectValue placeholder="직원 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map(({ id, name, position }) => (
                      <SelectItem key={id} value={String(id)}>
                        {name} ({position})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="attendance-date">날짜</Label>
                <Input
                  id="attendance-date"
                  type="date"
                  value={workDate}
                  onChange={(e) => setWorkDate(e.target.value)}
                />
              </div>
            </div>
          )}

          {existing ? (
            <div className="flex items-center justify-between gap-3 rounded-lg bg-warning-bg px-3 py-2.5 text-sm text-gray-900">
              이 날에는 이미 기록이 있습니다.
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onEditExisting(existing)}
              >
                기존 기록 수정
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                {TIME_FIELDS.map(({ key, label }) => (
                  <div key={key} className="min-w-0 space-y-1.5">
                    <Label htmlFor={`attendance-${key}`}>{label}</Label>
                    <Input
                      id={`attendance-${key}`}
                      type="time"
                      className="tabular-nums"
                      value={form[key]}
                      onChange={(e) => setField(key, e.target.value)}
                    />
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="attendance-note">비고</Label>
                <Textarea
                  id="attendance-note"
                  rows={2}
                  maxLength={500}
                  value={form.note}
                  onChange={(e) => setField('note', e.target.value)}
                />
              </div>
              <p className="rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-700">
                {error ? (
                  error
                ) : monthQuery.isError && !record ? (
                  '이미 있는 기록인지 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.'
                ) : minutes ? (
                  <>
                    근무{' '}
                    <strong className="font-bold text-mega">{formatMinutes(minutes.work)}</strong>
                    {minutes.rest > 0 && ` · 휴식 ${formatMinutes(minutes.rest)} 제외`}
                    {isNextDayCheckOut(form) && ' · 다음 날 퇴근'}
                  </>
                ) : (
                  '퇴근 시각이 없으면 근무시간과 급여에 들어가지 않습니다.'
                )}
              </p>
            </>
          )}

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

export default RecordDialog;
