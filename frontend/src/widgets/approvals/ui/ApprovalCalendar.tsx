import { format, getDaysInMonth, parseISO } from 'date-fns';
import { useState } from 'react';

import { formatShortDay } from '../model/approval';

import ApprovalRow from './ApprovalRow';

import type { Approval } from '../model/approval';
import type { ReactNode } from 'react';

import MonthNav from '@/shared/components/ui/MonthNav';
import { cn } from '@/shared/lib/utils';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const MAX_NAMES = 3;

interface ApprovalCalendarProps {
  approvals: Approval[];
  renderActions: (approval: Approval) => ReactNode;
}

/** 승인한 휴무와 교대를 날짜별로 본다. 날짜를 누르면 아래에 자세히 나온다 */
const ApprovalCalendar = ({ approvals, renderActions }: ApprovalCalendarProps) => {
  const today = format(new Date(), 'yyyy-MM-dd');
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);

  const approved = approvals.filter(({ status }) => status === 'APPROVED');
  const firstDay = parseISO(`${month}-01`);
  const dates = Array.from(
    { length: getDaysInMonth(firstDay) },
    (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`,
  );
  const getEntries = (date: string) =>
    approved.flatMap((approval) =>
      approval.days
        .filter((day) => day.date === date)
        .map(({ name }) => ({ key: `${approval.key}-${name}`, name, approval })),
    );
  const selectedApprovals = approved.filter(({ days }) =>
    days.some(({ date }) => date === selected),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <MonthNav month={month} onChange={setMonth} />
        <p className="flex gap-3 text-xs text-gray-600">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-blue-100" /> 휴무
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-teal-100" /> 교대·대타
          </span>
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200">
        <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50 text-center text-xs font-semibold text-gray-600">
          {WEEKDAYS.map((weekday) => (
            <span key={weekday} className="py-2">
              {weekday}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-px bg-gray-100">
          {Array.from({ length: firstDay.getDay() }, (_, index) => (
            <span key={index} className="bg-white" />
          ))}
          {dates.map((date) => {
            const entries = getEntries(date);
            return (
              <button
                key={date}
                type="button"
                aria-pressed={date === selected}
                aria-label={`${formatShortDay(date)} ${entries.length}건`}
                onClick={() => setSelected(date)}
                className={cn(
                  'flex min-h-16 min-w-0 cursor-pointer flex-col gap-0.5 p-1 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset sm:min-h-24 sm:p-1.5',
                  date === selected ? 'bg-mega-soft' : 'bg-white hover:bg-gray-50',
                )}
              >
                <span
                  className={cn(
                    'mb-0.5 flex size-6 items-center justify-center rounded-full text-xs tabular-nums',
                    date === today ? 'bg-mega font-bold text-white' : 'text-gray-700',
                  )}
                >
                  {Number(date.slice(8))}
                </span>
                {entries.slice(0, MAX_NAMES).map(({ key, name, approval }) => (
                  <span
                    key={key}
                    className={cn(
                      'w-full truncate rounded px-1 text-[11px] leading-5',
                      approval.kind === 'dayoff'
                        ? 'bg-blue-50 text-blue-900'
                        : 'bg-teal-50 text-teal-900',
                    )}
                  >
                    {name}
                  </span>
                ))}
                {entries.length > MAX_NAMES && (
                  <span className="px-1 text-[11px] text-gray-600">
                    +{entries.length - MAX_NAMES}
                  </span>
                )}
              </button>
            );
          })}
          {Array.from(
            { length: (7 - ((firstDay.getDay() + dates.length) % 7)) % 7 },
            (_, index) => (
              <span key={index} className="bg-white" />
            ),
          )}
        </div>
      </div>

      {selected.startsWith(month) && (
        <section aria-label="고른 날짜의 승인 내역">
          <h3 className="mb-2 text-base font-bold text-gray-900">{formatShortDay(selected)}</h3>
          {selectedApprovals.length === 0 ? (
            <p className="text-sm text-gray-600">승인한 휴무나 교대가 없습니다.</p>
          ) : (
            <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
              {selectedApprovals.map((approval) => (
                <ApprovalRow
                  key={approval.key}
                  approval={approval}
                  actions={renderActions(approval)}
                />
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
};

export default ApprovalCalendar;
