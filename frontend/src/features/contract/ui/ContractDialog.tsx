import { addDays, format, parseISO } from 'date-fns';
import { useState } from 'react';

import { useCreateContractMutation } from '../api/queries';
import { checkWorkDay, DAY_NAMES, formatHours } from '../model/contract';

import Field from './Field';
import WorkDaysEditor from './WorkDaysEditor';

import type { ContractDTO, ContractLinkDTO, ContractOptionsDTO, WorkDayDTO } from '../api/dto';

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
import { Input } from '@/shared/components/ui/input';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { Spinner } from '@/shared/components/ui/spinner';

const KINDS = [
  { key: 'full', label: '근로계약서 전체' },
  { key: 'addendum', label: '별첨만 (기간 갱신)' },
] as const;

/** Select 는 빈 값을 쓸 수 없다 */
const NONE = 'none';

interface ContractDialogProps {
  options: ContractOptionsDTO;
  contracts: ContractDTO[];
  onCreated: (link: ContractLinkDTO) => void;
  onClose: () => void;
}

/** 열 때마다 새로 마운트해서 사용한다 */
const ContractDialog = ({ options, contracts, onCreated, onClose }: ContractDialogProps) => {
  const [kind, setKind] = useState<(typeof KINDS)[number]['key']>('full');
  const [userId, setUserId] = useState<number | null>(null);
  const [form, setForm] = useState({
    name: '',
    birth_date: '',
    phone: '',
    start_date: '',
    end_date: '',
    effective_date: '',
  });
  /** 종료일 없는 계약 */
  const [isOpenEnded, setIsOpenEnded] = useState(false);
  const [days, setDays] = useState<WorkDayDTO[]>([]);
  const [weeklyOff, setWeeklyOff] = useState<number | null>(null);
  /** null 이면 기본 시급을 쓴다 */
  const [wageInput, setWageInput] = useState<string | null>(null);
  const createMutation = useCreateContractMutation();

  const employee = options.employees.find(({ id }) => id === userId);
  const minimumWage = options.minimum_wages[form.start_date.slice(0, 4)] ?? 0;
  const defaultWage = Math.max(minimumWage, employee?.wage ?? 0);
  const wage = wageInput === null ? defaultWage : Number(wageInput);

  const set = (changes: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...changes }));

  /** 직원을 고르면 인적사항과 지난 계약의 근무시간을 가져온다 */
  const selectEmployee = (id: number | null) => {
    const next = options.employees.find((each) => each.id === id);
    const last = contracts.find(
      ({ user_id, status, kind: lastKind }) =>
        id !== null && user_id === id && status === 'signed' && lastKind !== 'resign',
    );
    const schedule = last && 'schedule' in last.document ? last.document.schedule : null;
    const start = last?.end_date ? format(addDays(parseISO(last.end_date), 1), 'yyyy-MM-dd') : '';
    setUserId(id);
    setForm({
      name: next?.name ?? '',
      birth_date: next?.birth_date ?? '',
      phone: next?.phone ?? '',
      start_date: start,
      end_date: '',
      effective_date: start,
    });
    setDays(
      schedule?.days.map(({ day, start: from, end, break_start, break_end }) => ({
        day,
        start: from,
        end,
        break_start,
        break_end,
      })) ?? [],
    );
    setWeeklyOff(schedule?.weekly_off ?? null);
    setWageInput(null);
  };

  const changeDays = (next: WorkDayDTO[]) => {
    setDays(next);
    if (next.some(({ day }) => day === weeklyOff)) setWeeklyOff(null);
  };

  const checked = days.map(checkWorkDay);
  const weeklyMinutes = checked.reduce((sum, { minutes }) => sum + minutes, 0);
  const isReversed = !isOpenEnded && !!form.end_date && form.end_date < form.start_date;
  const wageError =
    kind === 'full' && form.start_date && wage < minimumWage
      ? `${form.start_date.slice(0, 4)}년 최저시급 ${minimumWage.toLocaleString()}원보다 낮습니다.`
      : undefined;
  const canSave =
    Object.entries(form).every(
      ([key, value]) => value.trim() !== '' || (key === 'end_date' && isOpenEnded),
    ) &&
    !isReversed &&
    days.length > 0 &&
    checked.every(({ error }) => !error) &&
    (kind === 'addendum' || (wage > 0 && !wageError)) &&
    !createMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    createMutation.mutate(
      {
        ...form,
        end_date: isOpenEnded ? null : form.end_date,
        kind,
        user_id: userId,
        weekly_off: weeklyOff,
        wage: kind === 'full' ? wage : null,
        days: days.map((day) => ({
          ...day,
          break_start: day.break_start || null,
          break_end: day.break_end || null,
        })),
      },
      { onSuccess: onCreated },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>근로계약서 작성</DialogTitle>
          <DialogDescription>
            주소는 받는 사람이 서명할 때 직접 입력합니다. 만든 뒤에는 내용을 고칠 수 없습니다.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5">
          <SegmentedTabs items={KINDS} value={kind} onChange={setKind} aria-label="계약서 종류" />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="contract-employee" label="받는 사람" className="sm:col-span-2">
              <Select
                value={userId === null ? NONE : String(userId)}
                onValueChange={(value) => selectEmployee(value === NONE ? null : Number(value))}
              >
                <SelectTrigger id="contract-employee" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>아직 가입하지 않은 사람 (직접 입력)</SelectItem>
                  {options.employees.map(({ id, name, position }) => (
                    <SelectItem key={id} value={String(id)}>
                      {name} · {position}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {userId === null && (
              <Field id="contract-name" label="이름" className="sm:col-span-2">
                <Input
                  id="contract-name"
                  maxLength={20}
                  value={form.name}
                  onChange={(e) => set({ name: e.target.value })}
                />
              </Field>
            )}
            <Field id="contract-birth" label="생년월일">
              <Input
                id="contract-birth"
                type="date"
                max="2099-12-31"
                value={form.birth_date}
                onChange={(e) => set({ birth_date: e.target.value })}
              />
            </Field>
            <Field id="contract-phone" label="연락처">
              <Input
                id="contract-phone"
                inputMode="tel"
                maxLength={13}
                placeholder="010-0000-0000"
                value={form.phone}
                onChange={(e) => set({ phone: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="contract-start" label="계약 시작일">
              <Input
                id="contract-start"
                type="date"
                max="2099-12-31"
                value={form.start_date}
                onChange={(e) =>
                  set({ start_date: e.target.value, effective_date: e.target.value })
                }
              />
            </Field>
            <Field
              id="contract-end"
              label="계약 종료일"
              error={isReversed ? '시작일보다 빠를 수 없습니다.' : undefined}
            >
              <Input
                id="contract-end"
                type="date"
                max="2099-12-31"
                disabled={isOpenEnded}
                value={isOpenEnded ? '' : form.end_date}
                onChange={(e) => set({ end_date: e.target.value })}
              />
            </Field>
            <Field id="contract-effective" label="적용시작일">
              <Input
                id="contract-effective"
                type="date"
                max="2099-12-31"
                value={form.effective_date}
                onChange={(e) => set({ effective_date: e.target.value })}
              />
            </Field>
          </div>

          <label className="flex cursor-pointer items-start gap-3 text-sm text-gray-900">
            <Checkbox
              className="size-5"
              checked={isOpenEnded}
              onCheckedChange={(checked) => setIsOpenEnded(checked === true)}
            />
            <span>
              종료일 없음 (무기한)
              <span className="mt-0.5 block text-xs text-gray-500">
                계약서에 '기간의 정함이 없는 근로계약'으로 적힙니다.
              </span>
            </span>
          </label>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-medium text-gray-900">근무 요일과 시간</p>
              <p className="text-sm text-gray-700 tabular-nums">1주 {formatHours(weeklyMinutes)}</p>
            </div>
            <WorkDaysEditor value={days} onChange={changeDays} />
            {weeklyMinutes > 40 * 60 && (
              <p className="text-xs text-danger">
                1주 소정근로시간은 40시간을 넘을 수 없습니다. 연장근로는 따로 합의해야 합니다.
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="contract-off"
              label="주휴일"
              hint={
                days.length > 0 && weeklyMinutes < 15 * 60
                  ? '1주 15시간 미만이면 주휴수당 대상이 아닙니다.'
                  : undefined
              }
            >
              <Select
                value={weeklyOff === null ? NONE : String(weeklyOff)}
                onValueChange={(value) => setWeeklyOff(value === NONE ? null : Number(value))}
              >
                <SelectTrigger id="contract-off" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>없음</SelectItem>
                  {DAY_NAMES.map(
                    (name, day) =>
                      !days.some((each) => each.day === day) && (
                        <SelectItem key={name} value={String(day)}>
                          {name}요일
                        </SelectItem>
                      ),
                  )}
                </SelectContent>
              </Select>
            </Field>
            {kind === 'full' && (
              <Field
                id="contract-wage"
                label="시급 (원)"
                error={wageError}
                hint="계약 시작 연도의 최저시급이 자동으로 들어갑니다."
              >
                <Input
                  id="contract-wage"
                  inputMode="numeric"
                  maxLength={7}
                  value={wageInput ?? (defaultWage || '')}
                  onChange={(e) => setWageInput(e.target.value.replace(/\D/g, ''))}
                />
              </Field>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" disabled={!canSave}>
              {createMutation.isPending ? <Spinner className="size-4" /> : '링크 만들기'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ContractDialog;
