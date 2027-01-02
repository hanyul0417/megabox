import { format } from 'date-fns';
import { CalendarPlus, Plus } from 'lucide-react';
import { useState } from 'react';

import {
  useAttendanceQuery,
  useDeleteAttendanceMutation,
  useDownloadAttendanceTemplateMutation,
  useEmployeesQuery,
  useExportAttendanceMutation,
  useUploadAttendanceMutation,
} from '../api/queries';
import { formatDay, groupByDay, groupByEmployee, needsCheck } from '../model/record';

import BulkDialog from './BulkDialog';
import GroupList from './GroupList';
import RecordDialog from './RecordDialog';
import RecordTable from './RecordTable';
import { RoundingButton, RoundingNotice } from './Rounding';

import type { AttendanceRecordDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import ExcelButtons from '@/shared/components/ui/ExcelButtons';
import MonthNav from '@/shared/components/ui/MonthNav';
import QueryState from '@/shared/components/ui/QueryState';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import { useMonthParam } from '@/shared/lib/useMonthParam';

type View = 'employee' | 'day' | 'check';
type OpenDialog =
  | { type: 'create' | 'bulk' }
  | { type: 'edit'; record: AttendanceRecordDTO }
  | { type: 'delete'; records: AttendanceRecordDTO[] };

const describeRecords = ([first, ...rest]: AttendanceRecordDTO[]) =>
  `${first.user_name ?? '이름 없음'} ${formatDay(first.work_date)}${rest.length > 0 ? ` 외 ${rest.length}건의` : ''} 기록`;

const AttendanceManagement = () => {
  const [month, setMonth] = useMonthParam();
  const [view, setView] = useState<View>('employee');
  /** 보기마다 고른 직원과 날짜. 달을 옮겨도 같은 직원을 계속 본다 */
  const [selected, setSelected] = useState({ employee: '', day: '' });
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const closeDialog = () => setDialog(null);

  const attendanceQuery = useAttendanceQuery(month);
  const employeesQuery = useEmployeesQuery();
  const deleteMutation = useDeleteAttendanceMutation();
  const templateMutation = useDownloadAttendanceTemplateMutation();
  const exportMutation = useExportAttendanceMutation();
  const uploadMutation = useUploadAttendanceMutation();
  const uploadErrors = uploadMutation.data?.errors ?? [];

  const records = attendanceQuery.data ?? [];
  const now = new Date();
  const checkRecords = records
    .filter((record) => needsCheck(record, now))
    .sort((a, b) => b.work_date.localeCompare(a.work_date));

  const groups =
    view === 'employee'
      ? groupByEmployee(records, employeesQuery.data ?? [])
      : view === 'day'
        ? groupByDay(records)
        : [];
  const group =
    view === 'check'
      ? undefined
      : (groups.find(({ key }) => key === selected[view]) ??
        groups.find(({ records: items }) => items.length > 0) ??
        groups[0]);

  const today = format(now, 'yyyy-MM-dd');
  const tableActions = {
    onEdit: (record: AttendanceRecordDTO) => setDialog({ type: 'edit', record }),
    onDelete: (targets: AttendanceRecordDTO[]) => setDialog({ type: 'delete', records: targets }),
  };

  const defaultUserId = view === 'employee' && group ? Number(group.key) : undefined;
  const bulkButton = (
    <Button variant="outline" onClick={() => setDialog({ type: 'bulk' })}>
      <CalendarPlus className="size-4" />
      일괄 등록
    </Button>
  );

  const renderRecords = () => {
    if (records.length === 0 && (view !== 'employee' || !group)) {
      return (
        <p className="py-16 text-center text-sm text-muted-foreground">
          이 달의 출퇴근 기록이 없습니다.
        </p>
      );
    }
    if (view === 'check') {
      return checkRecords.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          출퇴근이 빠졌거나 휴식이 부족한 기록이 없습니다.
        </p>
      ) : (
        <RecordTable
          key={`check-${month}`}
          title={
            <p className="text-sm text-gray-600">출퇴근이 빠졌거나 휴식이 부족한 기록입니다.</p>
          }
          records={checkRecords}
          showDate
          showName
          {...tableActions}
        />
      );
    }
    if (!group) return null;
    return (
      <div className="grid gap-4 lg:grid-cols-[264px_minmax(0,1fr)]">
        <GroupList
          key={view}
          label={view === 'employee' ? '직원' : '날짜'}
          groups={groups}
          unit={view === 'employee' ? '일' : '명'}
          searchLabel={view === 'employee' ? '이름 검색' : undefined}
          selectedKey={group.key}
          onSelect={(key) => setSelected((prev) => ({ ...prev, [view]: key }))}
        />
        <div className="min-w-0">
          {group.records.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-gray-200 py-16 text-sm text-gray-600">
              {group.title}님은 이 달의 출퇴근 기록이 없습니다.
              {bulkButton}
            </div>
          ) : (
            <RecordTable
              key={`${view}-${month}-${group.key}`}
              title={
                <h3 className="hidden text-base font-bold text-gray-900 lg:block">
                  {group.title}{' '}
                  <span className="text-sm font-normal text-gray-500">{group.position}</span>
                </h3>
              }
              records={group.records}
              showDate={view === 'employee'}
              showName={view === 'day'}
              {...tableActions}
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthNav month={month} onChange={setMonth} />
        <div className="flex w-full flex-wrap gap-2 *:[button]:flex-1 sm:w-auto sm:*:[button]:flex-none">
          <RoundingButton month={month} />
          <ExcelButtons
            onDownloadTemplate={() => templateMutation.mutate()}
            isDownloading={templateMutation.isPending}
            onSelectFile={(file) => uploadMutation.mutate(file)}
            isUploading={uploadMutation.isPending}
            onExport={() => exportMutation.mutate(month)}
            isExporting={exportMutation.isPending}
          />
          {bulkButton}
          <Button onClick={() => setDialog({ type: 'create' })}>
            <Plus className="size-4" />
            기록 추가
          </Button>
        </div>
      </div>

      <RoundingNotice key={month} month={month} />

      {uploadErrors.length > 0 && (
        <div className="rounded-lg bg-danger-bg p-3 text-sm text-gray-900">
          <div className="flex items-center justify-between gap-2">
            <strong className="text-danger">등록하지 못한 줄 {uploadErrors.length}개</strong>
            <Button variant="ghost" size="sm" onClick={() => uploadMutation.reset()}>
              닫기
            </Button>
          </div>
          <ul className="mt-1 max-h-36 space-y-1 overflow-y-auto">
            {uploadErrors.map((error) => (
              <li key={error}>{error.replace(/^Row (\d+):/, '$1번째 줄:')}</li>
            ))}
          </ul>
        </div>
      )}

      <SegmentedTabs
        aria-label="근태 보기"
        className="w-full sm:w-96"
        items={[
          { key: 'employee', label: '직원별' },
          { key: 'day', label: '날짜별' },
          { key: 'check', label: '확인 필요', count: checkRecords.length },
        ]}
        value={view}
        onChange={setView}
      />

      <QueryState query={attendanceQuery}>{renderRecords()}</QueryState>

      {(dialog?.type === 'create' || dialog?.type === 'edit') && (
        <RecordDialog
          key={dialog.type}
          record={dialog.type === 'edit' ? dialog.record : undefined}
          defaultUserId={defaultUserId}
          defaultDate={
            view === 'day' && group ? group.key : today.startsWith(month) ? today : `${month}-01`
          }
          onEditExisting={(record) => setDialog({ type: 'edit', record })}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'bulk' && (
        <BulkDialog month={month} defaultUserId={defaultUserId} onClose={closeDialog} />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          open
          title={`근태 기록 ${dialog.records.length}건을 삭제하시겠습니까?`}
          description={`${describeRecords(dialog.records)}이 삭제되고 급여가 다시 계산됩니다. 되돌릴 수 없습니다.`}
          confirmLabel="삭제"
          variant="destructive"
          isPending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(dialog.records, { onSuccess: closeDialog })}
          onCancel={closeDialog}
        />
      )}
    </div>
  );
};

export default AttendanceManagement;
