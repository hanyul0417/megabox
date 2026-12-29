import { format, parseISO } from 'date-fns';

import { useAuditLogsQuery } from '../api/queries';
import { describeDetails, getEventLabel } from '../model/describe';

import MonthNav from '@/shared/components/ui/MonthNav';
import QueryState from '@/shared/components/ui/QueryState';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import { useMonthParam } from '@/shared/lib/useMonthParam';

const AuditLogList = () => {
  const [month, setMonth] = useMonthParam();
  const logsQuery = useAuditLogsQuery(month);
  const logs = logsQuery.data ?? [];

  return (
    <div className="space-y-4">
      <MonthNav month={month} onChange={setMonth} />

      <QueryState query={logsQuery}>
        {logs.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            이 달의 변경 이력이 없습니다.
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>일시</TableHead>
                  <TableHead>작업</TableHead>
                  <TableHead>대상</TableHead>
                  <TableHead>내용</TableHead>
                  <TableHead>처리한 사람</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-gray-600 tabular-nums">
                      {format(parseISO(log.created_at), 'M.d HH:mm')}
                    </TableCell>
                    <TableCell className="font-semibold text-gray-900">
                      {getEventLabel(log.event_type)}
                    </TableCell>
                    <TableCell className="text-gray-900">{log.target_name ?? '-'}</TableCell>
                    <TableCell className="break-anywhere min-w-52 whitespace-normal text-gray-600">
                      {describeDetails(log) || '-'}
                    </TableCell>
                    <TableCell className="text-gray-900">{log.actor_name ?? '-'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </QueryState>
    </div>
  );
};

export default AuditLogList;
