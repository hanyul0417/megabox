import { useState } from 'react';
import { toast } from 'sonner';

import { useDayoffSettingQuery, useUpdateDayoffSettingMutation } from '../../api/queries';
import StandardCard from '../StandardCard';

import type { AnnualLeavePayMethod, DayoffSettingDTO } from '../../api/dto';

import { getErrorMessage } from '@/shared/api/error';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Label } from '@/shared/components/ui/label';
import QueryState from '@/shared/components/ui/QueryState';
import { cn } from '@/shared/lib/utils';

const METHODS: { value: AnnualLeavePayMethod; label: string; description: string }[] = [
  {
    value: 'scheduled',
    label: '소정근로시간',
    description: '직원마다 정한 소정근로시간만큼 지급합니다.',
  },
  {
    value: 'daily_avg',
    label: '하루 평균 근무시간',
    description: '그 달 총 근무시간을 근무일수로 나눈 만큼 지급합니다.',
  },
  {
    value: 'daily_avg_min_scheduled',
    label: '둘 중 많은 쪽',
    description: '하루 평균이 소정근로시간보다 적으면 소정근로시간으로 지급합니다.',
  },
];

const WorkRulesForm = ({ setting }: { setting: DayoffSettingDTO }) => {
  const [limit, setLimit] = useState(String(setting.monthly_limit));
  const [hours, setHours] = useState(String(setting.default_annual_leave_hours));
  const mutation = useUpdateDayoffSettingMutation();
  const onError = (error: unknown) => toast.error(getErrorMessage(error));

  const limitValue = Number(limit);
  const hoursValue = Number(hours);
  const isValid =
    limit !== '' &&
    Number.isInteger(limitValue) &&
    limitValue >= 0 &&
    hours !== '' &&
    hoursValue > 0 &&
    hoursValue <= 24;
  const isChanged =
    limitValue !== setting.monthly_limit || hoursValue !== setting.default_annual_leave_hours;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(
      { monthly_limit: limitValue, default_annual_leave_hours: hoursValue },
      { onError },
    );
  };

  return (
    <div className="space-y-6">
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="monthly-limit">주말·공휴일 휴무 한도 (월)</Label>
            <div className="relative">
              <Input
                id="monthly-limit"
                type="number"
                min={0}
                className="pr-10"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
              />
              <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-gray-500">
                회
              </span>
            </div>
            <p className="text-xs text-gray-600">
              0이면 무제한. 직원별 한도는 직원 관리에서 정합니다.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="default-hours">기본 소정근로시간</Label>
            <div className="relative">
              <Input
                id="default-hours"
                type="number"
                min={0}
                step={0.5}
                className="pr-12"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
              />
              <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-gray-500">
                시간
              </span>
            </div>
            <p className="text-xs text-gray-600">새로 가입하는 직원에게 자동으로 들어갑니다.</p>
          </div>
        </div>
        <Button type="submit" size="sm" disabled={!isValid || !isChanged || mutation.isPending}>
          저장
        </Button>
      </form>

      <div className="space-y-2">
        <h4 className="text-sm font-medium text-gray-900">연차수당 지급 방식</h4>
        <div role="radiogroup" aria-label="연차수당 지급 방식" className="space-y-2">
          {METHODS.map(({ value, label, description }) => {
            const isSelected = value === setting.annual_leave_pay_method;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={mutation.isPending}
                onClick={() =>
                  !isSelected &&
                  mutation.mutate(
                    { monthly_limit: setting.monthly_limit, annual_leave_pay_method: value },
                    { onError },
                  )
                }
                className={cn(
                  'block w-full cursor-pointer rounded-lg border px-4 py-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                  isSelected ? 'border-mega bg-mega-soft' : 'border-gray-200 hover:bg-gray-50',
                )}
              >
                <span
                  className={cn(
                    'block text-sm font-bold',
                    isSelected ? 'text-mega' : 'text-gray-900',
                  )}
                >
                  {label}
                </span>
                <span className="block text-sm text-gray-600">{description}</span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-gray-600">
          누르면 바로 저장됩니다. 급여에 직접 입력한 연차수당은 바뀌지 않습니다.
        </p>
      </div>
    </div>
  );
};

const WorkRulesCard = () => {
  const query = useDayoffSettingQuery();
  return (
    <StandardCard title="휴무·근로시간">
      <QueryState query={query}>{query.data && <WorkRulesForm setting={query.data} />}</QueryState>
    </StandardCard>
  );
};

export default WorkRulesCard;
