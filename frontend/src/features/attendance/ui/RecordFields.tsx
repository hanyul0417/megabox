import { useEmployeesQuery } from '../api/queries';
import { formatMinutes, getWorkMinutes, isNextDayCheckOut } from '../model/record';

import type { AttendanceForm } from '../model/record';

import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { Textarea } from '@/shared/components/ui/textarea';

const TIME_FIELDS = [
  { key: 'check_in', label: '출근' },
  { key: 'check_out', label: '퇴근' },
  { key: 'break_start', label: '휴식 시작' },
  { key: 'break_end', label: '휴식 종료' },
] as const;

interface EmployeeSelectProps {
  userId?: number;
  onChange: (userId: number) => void;
}

export const EmployeeSelect = ({ userId, onChange }: EmployeeSelectProps) => {
  const employees = [...(useEmployeesQuery().data ?? [])].sort((a, b) =>
    a.name.localeCompare(b.name, 'ko'),
  );
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor="attendance-user">직원</Label>
      <Select
        value={userId ? String(userId) : ''}
        onValueChange={(value) => onChange(Number(value))}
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
  );
};

interface RecordFieldsProps {
  form: AttendanceForm;
  onChange: (form: AttendanceForm) => void;
}

/** 출퇴근·휴식 시각과 비고 */
export const RecordFields = ({ form, onChange }: RecordFieldsProps) => (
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
            onChange={(e) => onChange({ ...form, [key]: e.target.value })}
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
        onChange={(e) => onChange({ ...form, note: e.target.value })}
      />
    </div>
  </>
);

/** 입력한 시각으로 계산한 하루 근무시간 */
export const WorkSummary = ({ form }: { form: AttendanceForm }) => {
  const minutes = getWorkMinutes(form);
  if (!minutes) return '퇴근 시각이 없으면 근무시간과 급여에 들어가지 않습니다.';
  return (
    <>
      근무 <strong className="font-bold text-mega">{formatMinutes(minutes.work)}</strong>
      {minutes.rest > 0 && ` · 휴식 ${formatMinutes(minutes.rest)} 제외`}
      {isNextDayCheckOut(form) && ' · 다음 날 퇴근'}
    </>
  );
};
