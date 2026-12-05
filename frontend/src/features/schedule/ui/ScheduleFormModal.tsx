import { isAxiosError } from 'axios';
import { format, parse } from 'date-fns';
import { ko } from 'date-fns/locale';
import { CalendarDays, CalendarPlus, Clock, Moon, User, Users, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import type { ScheduleCreateDTO, ScheduleUpdateDTO } from '../api/dto';
import type { ScheduleResponse, ScheduleUserOption } from '../model/type';

import { USER_ROLES } from '@/entities/user/model/role';
import { Button } from '@/shared/components/ui/button';
import { Calendar } from '@/shared/components/ui/calendar';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Label } from '@/shared/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui/select';
import { cn } from '@/shared/lib/utils';
import TimeInput from '@/shared/ui/TimeInput';

// 직급 필터 (기본: 크루)
const POSITION_FILTERS = [
  { value: 'all', label: '전체' },
  { value: USER_ROLES.CREW, label: '크루' },
  { value: USER_ROLES.ADMIN, label: '관리자' },
] as const;
type PositionFilter = (typeof POSITION_FILTERS)[number]['value'];
const DEFAULT_POSITION_FILTER: PositionFilter = USER_ROLES.CREW;

const DAY_LABEL_KO = ['일', '월', '화', '수', '목', '금', '토'] as const;
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const; // 월~일 표시 순서

export interface ShiftPresetItem {
  id: number;
  label: string;
  start_time: string;
  end_time: string;
  border_color: string;
  font_color: string;
}

interface ScheduleFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (scheduleWeekId: number, data: ScheduleCreateDTO) => void | Promise<void>;
  onUpdate?: (id: number, data: ScheduleUpdateDTO) => void;
  isPending?: boolean;
  employees: ScheduleUserOption[];
  scheduleWeekId: number;
  initialData?: ScheduleResponse;
  shiftPresets?: ShiftPresetItem[];
}

const ScheduleFormModal = ({
  open,
  onClose,
  onSubmit,
  onUpdate,
  isPending = false,
  employees,
  scheduleWeekId,
  initialData,
  shiftPresets = [],
}: ScheduleFormModalProps) => {
  const [positionFilter, setPositionFilter] = useState<PositionFilter>(DEFAULT_POSITION_FILTER);
  const [userId, setUserId] = useState<string>('');
  const [workDate, setWorkDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [activePreset, setActivePreset] = useState<number | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [warnOpen, setWarnOpen] = useState(false);
  const [warnMessage, setWarnMessage] = useState('');

  const isEditMode = Boolean(initialData);

  const isOvernight =
    startTime !== '' && endTime !== '' && endTime <= startTime && endTime !== startTime;

  useEffect(() => {
    if (open) {
      if (initialData) {
        // 수정 모드: 기존 직원이 목록에 보이도록 전체로
        setPositionFilter('all');
        setUserId(String(initialData.user_id));
        setWorkDate(initialData.work_date);
        setStartTime(initialData.start_time);
        setEndTime(initialData.end_time);
      } else {
        setPositionFilter(DEFAULT_POSITION_FILTER);
        setUserId('');
        setWorkDate('');
        setStartTime('');
        setEndTime('');
      }
      setActivePreset(null);
    }
  }, [open, initialData]);

  const selectedDate = workDate ? parse(workDate, 'yyyy-MM-dd', new Date()) : undefined;

  const filteredEmployees = useMemo(
    () =>
      positionFilter === 'all'
        ? employees
        : employees.filter((emp) => emp.position === positionFilter),
    [employees, positionFilter],
  );

  const handlePositionFilterChange = (value: string) => {
    const next = value as PositionFilter;
    setPositionFilter(next);
    // 선택된 직원이 새 필터에 없으면 선택 해제
    if (
      userId &&
      next !== 'all' &&
      employees.find((emp) => String(emp.id) === userId)?.position !== next
    ) {
      setUserId('');
    }
  };

  const resetForm = () => {
    setPositionFilter(DEFAULT_POSITION_FILTER);
    setUserId('');
    setWorkDate('');
    setStartTime('');
    setEndTime('');
    setActivePreset(null);
    setCalendarOpen(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const applyPreset = (preset: { id: number; start_time: string; end_time: string }) => {
    setStartTime(preset.start_time);
    setEndTime(preset.end_time);
    setActivePreset(preset.id);
  };

  const isFormValid =
    userId !== '' && workDate.trim() !== '' && startTime.trim() !== '' && endTime.trim() !== '';

  const unavailableTimesByUserId = useMemo(() => {
    const result: Record<number, NonNullable<ScheduleUserOption['unavailable_times']>> = {};
    for (const emp of employees) {
      if (emp.unavailable_times) result[emp.id] = emp.unavailable_times;
    }
    return result;
  }, [employees]);

  const selectedEmployeeTimes = userId ? unavailableTimesByUserId[Number(userId)] : undefined;

  const restrictionChips = useMemo(() => {
    if (!selectedEmployeeTimes) return [];
    const chips: { label: string; type: 'allday' | 'partial' }[] = [];
    for (const day of DAY_ORDER) {
      const cfg = selectedEmployeeTimes[String(day)];
      if (!cfg) continue;
      if (cfg.all_day) {
        chips.push({ label: DAY_LABEL_KO[day], type: 'allday' });
      } else if (cfg.slots?.length) {
        const slotStr = cfg.slots.map((s) => `${s.start}~${s.end}`).join(' ');
        chips.push({ label: `${DAY_LABEL_KO[day]} ${slotStr}`, type: 'partial' });
      }
    }
    return chips;
  }, [selectedEmployeeTimes]);

  const getRestrictionWarning = (): string | null => {
    if (!userId || !workDate) return null;
    const userTimes = unavailableTimesByUserId[Number(userId)];
    if (!userTimes) return null;
    const jsDay = new Date(workDate + 'T12:00:00').getDay();
    const cfg = userTimes[String(jsDay)];
    if (!cfg) return null;
    const dayName = DAY_LABEL_KO[jsDay];
    if (cfg.all_day) {
      return `이 직원의 ${dayName}요일은 고정 휴무입니다. 그래도 배정하시겠습니까?`;
    }
    if (cfg.slots && cfg.slots.length > 0) {
      const slotStr = cfg.slots.map((s) => `${s.start}~${s.end}`).join(', ');
      return `이 직원의 ${dayName}요일 ${slotStr} 시간대는 근무 불가입니다. 그래도 배정하시겠습니까?`;
    }
    return null;
  };

  const executeSubmit = async (force = false) => {
    if (!isFormValid) return;
    if (isEditMode && initialData && onUpdate) {
      onUpdate(initialData.id, {
        work_date: workDate,
        start_time: startTime,
        end_time: endTime,
        force,
      });
    } else {
      try {
        await onSubmit(scheduleWeekId, {
          user_id: Number(userId),
          work_date: workDate,
          start_time: startTime,
          end_time: endTime,
          force,
        });
      } catch (err: unknown) {
        if (isAxiosError(err) && err.response?.status === 409) {
          const detail = err.response.data?.detail;
          if (typeof detail === 'object' && detail !== null && 'message' in detail) {
            toast.error(detail.message as string);
          } else if (typeof detail === 'string') {
            toast.error(detail);
          } else {
            toast.error('해당 날짜에 충돌하는 일정이 있습니다.');
          }
          return;
        }
        throw err;
      }
    }
  };

  const handleSubmitClick = () => {
    if (!isFormValid) return;
    const warning = getRestrictionWarning();
    if (warning) {
      setWarnMessage(warning);
      setWarnOpen(true);
    } else {
      void executeSubmit();
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent showCloseButton={false} className="p-0 overflow-hidden max-w-md rounded-2xl">
        {/* Header with gradient */}
        <div className="bg-mega px-6 py-5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
            <CalendarPlus className="text-white size-5" />
          </div>
          <DialogTitle className="text-white font-bold">
            스케줄 {isEditMode ? '수정' : '생성'}
          </DialogTitle>
          <DialogClose
            className="ml-auto text-white/70 hover:text-white transition-colors rounded-lg hover:bg-white/10 p-1"
            onClick={handleClose}
            aria-label="닫기"
          >
            <X className="size-5" />
          </DialogClose>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Position filter */}
          <div className="space-y-2">
            <Label
              htmlFor="schedule-position"
              className="flex items-center gap-1.5 text-sm font-semibold text-gray-700"
            >
              <Users className="size-3.5 text-mega-secondary" />
              직급 선택
            </Label>
            <Select
              value={positionFilter}
              onValueChange={handlePositionFilterChange}
              disabled={isEditMode}
            >
              <SelectTrigger
                id="schedule-position"
                className="w-full rounded-xl h-11 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <SelectValue placeholder="직급을 선택하세요" />
              </SelectTrigger>
              <SelectContent>
                {POSITION_FILTERS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Employee select */}
          <div className="space-y-2">
            <Label
              htmlFor="schedule-user"
              className="flex items-center gap-1.5 text-sm font-semibold text-gray-700"
            >
              <User className="size-3.5 text-mega-secondary" />
              직원 선택
            </Label>
            <Select value={userId} onValueChange={setUserId} disabled={isEditMode}>
              <SelectTrigger
                id="schedule-user"
                className="w-full rounded-xl h-11 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <SelectValue
                  placeholder={
                    filteredEmployees.length === 0
                      ? '해당 직급의 직원이 없습니다'
                      : '직원을 선택하세요'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {filteredEmployees.map((emp) => (
                  <SelectItem key={emp.id} value={String(emp.id)}>
                    {emp.name}
                    <span className="text-muted-foreground ml-1 text-xs">({emp.position})</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* 고정 휴무 정보 패널 */}
            {userId && (
              <div className={cn(
                'rounded-xl px-3 py-2.5 text-xs border',
                restrictionChips.length > 0
                  ? 'bg-amber-50 border-amber-100'
                  : 'bg-gray-50 border-gray-100',
              )}>
                <p className="text-[11px] font-semibold text-gray-500 mb-1.5">고정 휴무 현황</p>
                {restrictionChips.length === 0 ? (
                  <span className="text-gray-400">설정된 고정 휴무 없음</span>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {restrictionChips.map((chip, i) => (
                      <span
                        key={i}
                        className={cn(
                          'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium',
                          chip.type === 'allday'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-700',
                        )}
                      >
                        {chip.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Work date */}
          <div className="space-y-2">
            <Label
              htmlFor="schedule-date"
              className="flex items-center gap-1.5 text-sm font-semibold text-gray-700"
            >
              <CalendarPlus className="size-3.5 text-mega-secondary" />
              근무 날짜
            </Label>
            <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
              <PopoverTrigger asChild>
                <button
                  id="schedule-date"
                  type="button"
                  className={cn(
                    'flex h-11 w-full items-center gap-2 rounded-xl border border-input bg-background px-3 text-sm transition-colors',
                    'hover:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                    !workDate && 'text-muted-foreground',
                  )}
                >
                  <CalendarDays className="size-4 text-mega-secondary shrink-0" />
                  {workDate
                    ? format(selectedDate!, 'yyyy년 M월 d일 (eee)', { locale: ko })
                    : '날짜를 선택하세요'}
                </button>
              </PopoverTrigger>
              <PopoverContent align="start">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => {
                    if (date) {
                      setWorkDate(format(date, 'yyyy-MM-dd'));
                      setCalendarOpen(false);
                    }
                  }}
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Shift presets */}
          {shiftPresets.length > 0 && (
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5 text-sm font-semibold text-gray-700">
                <Clock className="size-3.5 text-mega-secondary" />
                시프트 빠른 선택
              </Label>
              <div className="grid grid-cols-4 gap-2">
                {shiftPresets.map((preset) => {
                  const isActive = activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className={cn(
                        'flex flex-col items-center gap-1 px-2 py-2.5 rounded-xl border-2 text-xs font-semibold transition-all',
                        isActive && 'ring-2',
                      )}
                      style={{
                        borderColor: preset.border_color,
                        color: preset.font_color,
                        ...(isActive ? { boxShadow: `0 0 0 2px ${preset.border_color}40` } : {}),
                      }}
                    >
                      <span>{preset.label}</span>
                      <span className="text-[9px] font-normal opacity-70 leading-none">
                        {preset.start_time}~{preset.end_time}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Time fields */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label
                htmlFor="schedule-start-time"
                className="flex items-center gap-1.5 text-sm font-semibold text-gray-700"
              >
                <Clock className="size-3.5 text-mega-secondary" />
                시작 시간
              </Label>
              <TimeInput
                id="schedule-start-time"
                value={startTime}
                onChange={(v) => {
                  setStartTime(v);
                  setActivePreset(null);
                }}
              />
            </div>
            <div className="space-y-2">
              <Label
                htmlFor="schedule-end-time"
                className="flex items-center gap-1.5 text-sm font-semibold text-gray-700"
              >
                <Clock className="size-3.5 text-mega-secondary" />
                종료 시간
              </Label>
              <TimeInput
                id="schedule-end-time"
                value={endTime}
                onChange={(v) => {
                  setEndTime(v);
                  setActivePreset(null);
                }}
              />
            </div>
          </div>

          {/* Overnight indicator */}
          {isOvernight && (
            <div className="flex items-center gap-2 px-4 py-2.5 bg-navy-50 border border-navy-200 rounded-xl text-xs text-navy-700">
              <Moon className="size-3.5 shrink-0 text-navy-500" />
              <span>
                야간 근무입니다. 종료 시간이 다음 날 <strong>{endTime}</strong>으로 처리됩니다.
              </span>
            </div>
          )}
        </div>

        {/* Footer */}
        <DialogFooter className="px-6 pb-6 gap-2 sm:flex-row">
          <Button
            variant="outline"
            onClick={handleClose}
            className="flex-1 rounded-xl h-10"
            disabled={isPending}
          >
            취소
          </Button>
          <Button
            className="flex-1 bg-mega-secondary hover:bg-mega text-white rounded-xl h-10 shadow-sm"
            onClick={handleSubmitClick}
            disabled={isPending || !isFormValid}
          >
            {isPending
              ? isEditMode
                ? '수정 중...'
                : '생성 중...'
              : isEditMode
                ? '수정하기'
                : '생성하기'}
          </Button>
        </DialogFooter>
      </DialogContent>

      <ConfirmDialog
        open={warnOpen}
        title="고정 휴무 배정 확인"
        description={warnMessage}
        confirmLabel="그래도 배정"
        cancelLabel="취소"
        variant="default"
        onConfirm={() => {
          setWarnOpen(false);
          void executeSubmit(true);
        }}
        onCancel={() => setWarnOpen(false)}
      />
    </Dialog>
  );
};

export default ScheduleFormModal;
