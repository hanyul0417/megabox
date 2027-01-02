import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { useUpdateAdminUserMutation } from '../../api/queries';
import { getFixedDayoffs, hasInvalidSlot, toUnavailableTimes, WEEK } from '../../model/staff';
import StandardCard from '../StandardCard';

import type { AdminUserDTO, UnavailableDayConfig } from '../../api/dto';

import { getErrorMessage } from '@/shared/api/error';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';
import TimeInput from '@/shared/ui/TimeInput';

type Mode = 'free' | 'all' | 'time';

const MODES: [Mode, string][] = [
  ['free', '근무 가능'],
  ['all', '종일 불가'],
  ['time', '시간대 불가'],
];

const DEFAULT_SLOT = { start: '09:00', end: '18:00' };

const getMode = ({ all_day, slots }: UnavailableDayConfig): Mode =>
  all_day ? 'all' : slots.length > 0 ? 'time' : 'free';

/** 요일마다 근무할 수 없는 시간. 근무표를 짤 때 확인한다 */
const FixedDayoffCard = ({ user }: { user: AdminUserDTO }) => {
  const [draft, setDraft] = useState<Record<string, UnavailableDayConfig> | null>(null);
  const mutation = useUpdateAdminUserMutation();
  const days = draft ?? getFixedDayoffs(user);
  const isFree = WEEK.every(([key]) => getMode(days[key]) === 'free');

  const setDay = (key: string, day: UnavailableDayConfig) => setDraft({ ...days, [key]: day });

  const setMode = (key: string, mode: Mode) => {
    const { slots } = days[key];
    setDay(key, {
      all_day: mode === 'all',
      slots: mode === 'time' ? (slots.length > 0 ? slots : [DEFAULT_SLOT]) : [],
    });
  };

  const handleSave = () => {
    if (hasInvalidSlot(days)) {
      toast.error('시간대의 시작과 끝을 모두 입력하세요.');
      return;
    }
    mutation.mutate(
      { memberId: user.id, data: { unavailable_times: toUnavailableTimes(days) } },
      {
        onSuccess: () => {
          toast.success(`${user.name}님의 고정 휴무를 저장했습니다.`);
          setDraft(null);
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  };

  if (!draft) {
    return (
      <StandardCard
        title="고정 휴무"
        actions={
          <Button
            variant="outline"
            size="sm"
            aria-label="고정 휴무 수정"
            onClick={() => setDraft(days)}
          >
            수정
          </Button>
        }
      >
        <ul className="grid grid-cols-7 gap-1.5">
          {WEEK.map(([key, label]) => {
            const mode = getMode(days[key]);
            return (
              <li
                key={key}
                className={cn(
                  'min-w-0 rounded-lg py-2 text-center text-xs',
                  mode === 'all' && 'bg-navy-800 text-white',
                  mode === 'time' && 'bg-navy-100 text-navy-900',
                  mode === 'free' && 'bg-gray-50 text-gray-500',
                )}
              >
                <p className="text-sm font-bold">{label}</p>
                {mode === 'all' && <p>종일</p>}
                {mode === 'free' && <p aria-label="근무 가능">-</p>}
                {mode === 'time' &&
                  days[key].slots.map(({ start, end }) => (
                    <p key={start + end} className="leading-4 tabular-nums">
                      {start}
                      <wbr />~{end}
                    </p>
                  ))}
              </li>
            );
          })}
        </ul>
        {isFree && <p className="mt-3 text-sm text-gray-600">정해진 휴무가 없습니다.</p>}
      </StandardCard>
    );
  }

  return (
    <StandardCard
      title="고정 휴무"
      className="border-mega"
      actions={
        <>
          <Button
            variant="outline"
            size="sm"
            disabled={mutation.isPending}
            onClick={() => setDraft(null)}
          >
            취소
          </Button>
          <Button size="sm" disabled={mutation.isPending} onClick={handleSave}>
            저장
          </Button>
        </>
      }
    >
      <ul className="divide-y divide-gray-100">
        {WEEK.map(([key, label]) => {
          const day = days[key];
          const mode = getMode(day);
          return (
            <li key={key} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-2.5">
              <span className="w-5 leading-9 font-bold text-gray-900">{label}</span>
              <div role="group" aria-label={`${label}요일`} className="flex gap-1.5">
                {MODES.map(([value, modeLabel]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={mode === value}
                    onClick={() => setMode(key, value)}
                    className={cn(
                      'h-9 cursor-pointer rounded-lg border px-2.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      mode === value
                        ? 'border-mega bg-mega text-white'
                        : 'border-gray-200 text-gray-700 hover:bg-gray-50',
                    )}
                  >
                    {modeLabel}
                  </button>
                ))}
              </div>
              {mode === 'time' && (
                <div className="space-y-2">
                  {day.slots.map((slot, index) => {
                    const setSlot = (change: Partial<typeof slot>) =>
                      setDay(key, {
                        ...day,
                        slots: day.slots.map((item, i) =>
                          i === index ? { ...item, ...change } : item,
                        ),
                      });
                    return (
                      <div key={index} className="flex items-center gap-1.5">
                        <label htmlFor={`slot-${key}-${index}-start`} className="sr-only">
                          {label}요일 {index + 1}번째 시작 시각
                        </label>
                        <TimeInput
                          id={`slot-${key}-${index}-start`}
                          className="h-9 w-20"
                          value={slot.start}
                          onChange={(start) => setSlot({ start })}
                        />
                        ~
                        <label htmlFor={`slot-${key}-${index}-end`} className="sr-only">
                          {label}요일 {index + 1}번째 끝 시각
                        </label>
                        <TimeInput
                          id={`slot-${key}-${index}-end`}
                          className="h-9 w-20"
                          value={slot.end}
                          onChange={(end) => setSlot({ end })}
                        />
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`${label}요일 ${index + 1}번째 시간대 삭제`}
                          onClick={() =>
                            setDay(key, {
                              ...day,
                              slots: day.slots.filter((_, i) => i !== index),
                            })
                          }
                        >
                          <X className="size-4" />
                        </Button>
                      </div>
                    );
                  })}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDay(key, { ...day, slots: [...day.slots, DEFAULT_SLOT] })}
                  >
                    <Plus className="size-4" />
                    시간대 추가
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </StandardCard>
  );
};

export default FixedDayoffCard;
