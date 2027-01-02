import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';

import {
  formatDay,
  formatHours,
  formatTime,
  getRecordKey,
  isMissingCheckOut,
  isNextDayCheckOut,
  sumHours,
} from '../model/record';

import type { AttendanceRecordDTO } from '../api/dto';
import type { ReactNode } from 'react';

import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Checkbox } from '@/shared/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';

interface RecordTableProps {
  title: ReactNode;
  records: AttendanceRecordDTO[];
  /** 이미 고른 직원이나 날짜는 줄마다 되풀이하지 않는다 */
  showDate: boolean;
  showName: boolean;
  onEdit: (record: AttendanceRecordDTO) => void;
  onDelete: (records: AttendanceRecordDTO[]) => void;
}

/** 보는 직원이나 날짜가 바뀌면 새로 마운트해서 선택을 비운다 */
const RecordTable = ({
  title,
  records,
  showDate,
  showName,
  onEdit,
  onDelete,
}: RecordTableProps) => {
  const now = new Date();
  const hours = sumHours(records);
  const labelColumns = Number(showDate) + Number(showName);

  const [selectedKeys, setSelectedKeys] = useState<ReadonlySet<string>>(new Set());
  const selected = records.filter((record) => selectedKeys.has(getRecordKey(record)));
  const isAllSelected = selected.length === records.length;

  const toggle = (key: string) =>
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const renderCheckOut = (record: AttendanceRecordDTO) => {
    if (record.check_out) {
      return (
        <>
          {formatTime(record.check_out)}
          {isNextDayCheckOut(record) && <span className="ml-1 text-xs text-gray-500">다음 날</span>}
        </>
      );
    }
    return isMissingCheckOut(record, now) ? (
      <Badge variant="danger">퇴근 누락</Badge>
    ) : (
      <Badge variant="info">근무 중</Badge>
    );
  };

  const renderRecord = (record: AttendanceRecordDTO) => {
    const name = `${record.user_name ?? '이름 없음'} ${formatDay(record.work_date)}`;
    const key = getRecordKey(record);
    const isSelected = selectedKeys.has(key);
    return (
      <TableRow key={key} data-state={isSelected ? 'selected' : undefined}>
        <TableCell className="py-1.5">
          <Checkbox
            aria-label={`${name} 선택`}
            checked={isSelected}
            onCheckedChange={() => toggle(key)}
          />
        </TableCell>
        {showDate && (
          <TableCell className="py-1.5 font-semibold text-gray-900 tabular-nums">
            {formatDay(record.work_date)}
          </TableCell>
        )}
        {showName && (
          <TableCell className="py-1.5">
            <span className="font-semibold text-gray-900">{record.user_name ?? '이름 없음'}</span>{' '}
            <span className="text-gray-500">{record.position}</span>
          </TableCell>
        )}
        <TableCell className="py-1.5 text-gray-900 tabular-nums">
          {record.check_in ? (
            formatTime(record.check_in)
          ) : (
            <Badge variant="danger">출근 누락</Badge>
          )}
        </TableCell>
        <TableCell className="py-1.5 text-gray-900 tabular-nums">
          {renderCheckOut(record)}
        </TableCell>
        <TableCell className="py-1.5 text-gray-600 tabular-nums">
          {record.break_start
            ? `${formatTime(record.break_start)} ~ ${record.break_end ? formatTime(record.break_end) : ''}`
            : '-'}
          {record.break_warning && (
            <Badge variant="warning" className="ml-2" title={record.break_warning}>
              휴식 부족
            </Badge>
          )}
        </TableCell>
        <TableCell className="py-1.5 text-right font-semibold text-gray-900 tabular-nums">
          {record.check_out ? formatHours(record.total_work_hours) : '-'}
        </TableCell>
        <TableCell className="py-1.5 text-right text-gray-600 tabular-nums">
          {record.day_hours > 0 ? formatHours(record.day_hours) : '-'}
        </TableCell>
        <TableCell className="py-1.5 text-right text-gray-600 tabular-nums">
          {record.night_hours > 0 ? formatHours(record.night_hours) : '-'}
        </TableCell>
        <TableCell className="max-w-48 truncate py-1.5 text-gray-600" title={record.note ?? ''}>
          {record.note}
        </TableCell>
        <TableCell className="py-1.5 text-right">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`${name} 수정`}
            onClick={() => onEdit(record)}
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-gray-400 hover:bg-red-50 hover:text-red-500"
            aria-label={`${name} 삭제`}
            onClick={() => onDelete([record])}
          >
            <Trash2 className="size-4" />
          </Button>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <div className="space-y-2">
      {/* 선택해도 표가 밀리지 않게 높이를 미리 잡아 둔다 */}
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        {title}
        {selected.length > 0 && (
          <div className="ml-auto flex items-center gap-2 text-sm text-gray-700">
            {selected.length}건 선택
            <Button variant="ghost" size="sm" onClick={() => setSelectedKeys(new Set())}>
              선택 해제
            </Button>
            <Button variant="destructive" size="sm" onClick={() => onDelete(selected)}>
              <Trash2 className="size-4" />
              선택 삭제
            </Button>
          </div>
        )}
      </div>
      <div className="overflow-hidden rounded-xl border border-gray-200">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  aria-label="모두 선택"
                  checked={isAllSelected}
                  onCheckedChange={() =>
                    setSelectedKeys(new Set(isAllSelected ? [] : records.map(getRecordKey)))
                  }
                />
              </TableHead>
              {showDate && <TableHead>날짜</TableHead>}
              {showName && <TableHead>직원</TableHead>}
              <TableHead>출근</TableHead>
              <TableHead>퇴근</TableHead>
              <TableHead>휴식</TableHead>
              <TableHead className="text-right">근무</TableHead>
              <TableHead className="text-right">주간</TableHead>
              <TableHead className="text-right">야간</TableHead>
              <TableHead>비고</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>{records.map(renderRecord)}</TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={labelColumns + 4} className="text-gray-700">
                합계 {records.length}건
              </TableCell>
              <TableCell className="text-right font-bold text-mega tabular-nums">
                {formatHours(hours.total)}
              </TableCell>
              <TableCell className="text-right text-gray-700 tabular-nums">
                {formatHours(hours.day)}
              </TableCell>
              <TableCell className="text-right text-gray-700 tabular-nums">
                {formatHours(hours.night)}
              </TableCell>
              <TableCell colSpan={2} />
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    </div>
  );
};

export default RecordTable;
