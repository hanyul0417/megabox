import { format, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';
import { useState } from 'react';

import { useAttendanceIssuesQuery } from '../api/queries';

import LateSetting from './LateSetting';

import type { AttendanceIssueDTO, AttendanceIssueKind } from '../api/dto';

import MonthNav from '@/shared/components/ui/MonthNav';
import QueryState from '@/shared/components/ui/QueryState';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import { useMonthParam } from '@/shared/lib/useMonthParam';
import { cn } from '@/shared/lib/utils';

const KINDS: Record<AttendanceIssueKind, { label: string; className: string }> = {
  late: { label: '지각', className: 'bg-warning-bg text-warning' },
  absent: { label: '미출근', className: 'bg-danger-bg text-danger' },
  no_check_out: { label: '퇴근 누락', className: 'bg-gray-100 text-gray-700' },
};
const TABS = [
  { key: 'all', label: '전체' },
  { key: 'late', label: KINDS.late.label },
  { key: 'absent', label: KINDS.absent.label },
  { key: 'no_check_out', label: KINDS.no_check_out.label },
] as const;

const formatDuration = (minutes: number) =>
  [minutes >= 60 && `${Math.floor(minutes / 60)}시간`, minutes % 60 > 0 && `${minutes % 60}분`]
    .filter(Boolean)
    .join(' ');

const AttendanceIssues = () => {
  const [month, setMonth] = useMonthParam();
  const [filter, setFilter] = useState<AttendanceIssueKind | 'all'>('all');
  const issuesQuery = useAttendanceIssuesQuery(month);
  const allIssues = issuesQuery.data ?? [];
  const issues = allIssues.filter(({ kind }) => filter === 'all' || kind === filter);

  const renderIssue = (issue: AttendanceIssueDTO) => (
    <TableRow key={`${issue.user_id}-${issue.work_date}-${issue.kind}`}>
      <TableCell className="tabular-nums">
        {format(parseISO(issue.work_date), 'M.d (E)', { locale: ko })}
      </TableCell>
      <TableCell>
        <span className="font-semibold text-gray-900">{issue.user_name}</span>{' '}
        <span className="text-gray-500">{issue.position}</span>
      </TableCell>
      <TableCell>
        <span
          className={cn(
            'inline-block rounded-md px-1.5 py-1 text-[11px] leading-none font-bold',
            KINDS[issue.kind].className,
          )}
        >
          {KINDS[issue.kind].label}
        </span>
        {issue.late_minutes !== null && (
          <span className="ml-2 text-gray-900 tabular-nums">
            {formatDuration(issue.late_minutes)}
          </span>
        )}
      </TableCell>
      <TableCell className="text-gray-600 tabular-nums">
        {issue.scheduled_start
          ? `${issue.scheduled_start} ~ ${issue.scheduled_end}`
          : '스케줄 없음'}
      </TableCell>
      <TableCell className="tabular-nums">{issue.check_in ?? '-'}</TableCell>
      <TableCell className="tabular-nums">{issue.check_out ?? '-'}</TableCell>
    </TableRow>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <MonthNav month={month} onChange={setMonth} />
          <LateSetting />
        </div>
        <SegmentedTabs
          aria-label="근태 이상 구분"
          className="w-full sm:w-96"
          items={TABS}
          value={filter}
          onChange={setFilter}
        />
      </div>

      <QueryState query={issuesQuery}>
        {issues.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            이 달에 확인할 근태가 없습니다.
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>날짜</TableHead>
                  <TableHead>직원</TableHead>
                  <TableHead>구분</TableHead>
                  <TableHead>스케줄</TableHead>
                  <TableHead>출근</TableHead>
                  <TableHead>퇴근</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>{issues.map(renderIssue)}</TableBody>
            </Table>
          </div>
        )}
      </QueryState>
    </div>
  );
};

export default AttendanceIssues;
