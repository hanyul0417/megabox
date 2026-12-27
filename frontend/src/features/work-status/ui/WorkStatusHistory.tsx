import { memo } from 'react';

import type { WorkStatusResponseDTO } from '@/entities/work-status/api/dto';

import { cn } from '@/shared/lib/utils';

// ── 유틸 ──────────────────────────────────────────────────────────────────
// 백엔드에서 "HH:MM:SS" 형식으로 반환됨
function formatTime(timeString: string | null | undefined): string {
  if (!timeString) return '-';
  return timeString.slice(0, 5); // "HH:MM"
}

function formatMinutes(minutes: number): string {
  if (minutes <= 0) return '-';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}분`;
  if (m === 0) return `${h}시간`;
  return `${h}시간 ${m}분`;
}

interface WorkStatusHistoryProps {
  record: WorkStatusResponseDTO | null | undefined;
  isLoading?: boolean;
}

export const WorkStatusHistory = memo(({ record, isLoading }: WorkStatusHistoryProps) => {
  if (isLoading) {
    return <div className="h-20 animate-pulse rounded-xl bg-gray-100" />;
  }

  const items = [
    { label: '출근', time: record?.check_in },
    { label: '휴식', time: record?.break_start },
    { label: '복귀', time: record?.break_end },
    { label: '퇴근', time: record?.check_out },
  ];
  const totalWork =
    record?.total_work_hours != null
      ? `${record.total_work_hours.toFixed(2)}시간`
      : (record?.total_work_minutes ?? 0) > 0
        ? formatMinutes(record?.total_work_minutes ?? 0)
        : null;

  return (
    <section className="border-t border-gray-100 pt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-bold text-gray-900">오늘 기록</h2>
        {totalWork && (
          <p className="text-sm text-gray-500 tabular-nums">
            총 근무 <strong className="font-semibold text-gray-900">{totalWork}</strong>
            {(record?.night_hours ?? 0) > 0 && ` · 야간 ${record?.night_hours?.toFixed(2)}시간`}
          </p>
        )}
      </div>
      <dl className="mt-4 grid grid-cols-4">
        {items.map(({ label, time }) => (
          <div key={label}>
            <div
              className={cn('mb-3 h-1 rounded-full', time ? 'bg-mega-secondary' : 'bg-gray-100')}
            />
            <dt className="text-sm text-gray-500">{label}</dt>
            <dd
              className={cn(
                'mt-0.5 text-xl font-bold tabular-nums',
                time ? 'text-gray-900' : 'text-gray-300',
              )}
            >
              {formatTime(time)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
});

WorkStatusHistory.displayName = 'WorkStatusHistory';
