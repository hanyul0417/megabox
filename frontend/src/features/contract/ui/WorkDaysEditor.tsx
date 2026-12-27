import { checkWorkDay, DAY_NAMES, formatHours } from '../model/contract';

import type { WorkDayDTO } from '../api/dto';

import { Checkbox } from '@/shared/components/ui/checkbox';
import { Input } from '@/shared/components/ui/input';

const TIMES = [
  ['start', '시업'],
  ['end', '종업'],
  ['break_start', '휴게 시작'],
  ['break_end', '휴게 끝'],
] as const;

interface WorkDaysEditorProps {
  value: WorkDayDTO[];
  onChange: (days: WorkDayDTO[]) => void;
}

/** 근무 요일과 시간. 요일을 추가하면 마지막에 고른 요일의 시간을 그대로 가져온다 */
const WorkDaysEditor = ({ value, onChange }: WorkDaysEditorProps) => {
  const toggle = (day: number, checked: boolean) => {
    if (!checked) return onChange(value.filter((each) => each.day !== day));
    const base = value.at(-1) ?? { start: '', end: '', break_start: null, break_end: null };
    onChange([...value, { ...base, day }]);
  };

  return (
    <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
      {DAY_NAMES.map((name, day) => {
        const row = value.find((each) => each.day === day);
        const { minutes, error } = row ? checkWorkDay(row) : { minutes: 0, error: undefined };
        return (
          <li key={name} className="px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <label className="flex min-h-10 w-14 cursor-pointer items-center gap-2.5 text-sm font-semibold text-gray-900">
                <Checkbox
                  className="size-5"
                  checked={!!row}
                  onCheckedChange={(checked) => toggle(day, checked === true)}
                />
                {name}
              </label>
              {row && (
                <>
                  <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:flex-1 sm:grid-cols-4">
                    {TIMES.map(([key, label]) => (
                      <label key={key} className="min-w-0 text-xs text-gray-500">
                        {label}
                        <Input
                          type="time"
                          aria-label={`${name}요일 ${label}`}
                          className="mt-0.5 px-2"
                          value={row[key] ?? ''}
                          onChange={(e) =>
                            onChange(
                              value.map((each) =>
                                each === row ? { ...row, [key]: e.target.value } : each,
                              ),
                            )
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <span className="w-24 text-right text-sm text-gray-700 tabular-nums max-sm:hidden">
                    {!error && formatHours(minutes)}
                  </span>
                </>
              )}
            </div>
            {error && <p className="mt-1.5 text-xs text-danger sm:pl-18">{error}</p>}
          </li>
        );
      })}
    </ul>
  );
};

export default WorkDaysEditor;
