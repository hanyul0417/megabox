import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import {
  useDeleteDistributorMutation,
  useDistributorsQuery,
  useDownloadDistributorTemplateMutation,
  useUploadDistributorsMutation,
} from '../api/queries';

import DistributorDialog from './DistributorDialog';

import type { DistributorDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import ExcelButtons from '@/shared/components/ui/ExcelButtons';
import QueryState from '@/shared/components/ui/QueryState';
import SearchBox from '@/shared/components/ui/SearchBox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';
import { formatWeekRange } from '@/shared/lib/weekday';

type OpenDialog = { type: 'create' } | { type: 'edit' | 'delete'; distributor: DistributorDTO };

const DistributorManagement = () => {
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const distributorsQuery = useDistributorsQuery();
  const deleteMutation = useDeleteDistributorMutation();
  const uploadMutation = useUploadDistributorsMutation();
  const templateMutation = useDownloadDistributorTemplateMutation();
  const closeDialog = () => setDialog(null);

  const allDistributors = distributorsQuery.data ?? [];
  const keyword = search.trim().toLowerCase();
  const distributors = allDistributors.filter(({ name }) => name.toLowerCase().includes(keyword));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-700">총 {distributors.length}곳</p>
        <div className="flex w-full flex-wrap gap-2 *:[button]:flex-1 sm:w-auto sm:*:[button]:flex-none">
          <SearchBox label="업체명 검색" value={search} onChange={setSearch} />
          <ExcelButtons
            uploadLabel="대량등록"
            onDownloadTemplate={() => templateMutation.mutate()}
            isDownloading={templateMutation.isPending}
            onSelectFile={(file) => uploadMutation.mutate(file)}
            isUploading={uploadMutation.isPending}
          />
          <Button onClick={() => setDialog({ type: 'create' })}>
            <Plus className="size-4" />
            배급사 추가
          </Button>
        </div>
      </div>

      <QueryState query={distributorsQuery}>
        {distributors.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {allDistributors.length > 0
              ? '조건에 맞는 배급사가 없습니다.'
              : '등록된 배급사가 없습니다. 엑셀 양식을 채워 한 번에 등록할 수 있습니다.'}
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>업체명</TableHead>
                  <TableHead>은행</TableHead>
                  <TableHead>계좌번호</TableHead>
                  <TableHead>부금담당자</TableHead>
                  <TableHead>이메일</TableHead>
                  <TableHead>연락처</TableHead>
                  <TableHead className="w-24" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {distributors.map((distributor) => (
                  <TableRow key={distributor.id}>
                    <TableCell className="min-w-40 py-1.5 font-semibold whitespace-normal text-gray-900">
                      {distributor.name}
                      {distributor.settlement === 'weekly' && (
                        <span className="ml-2 text-xs font-normal text-gray-600">
                          주정산 ({formatWeekRange(distributor.settlement_day)})
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="py-1.5 text-gray-900">{distributor.bank}</TableCell>
                    <TableCell className="py-1.5 text-gray-900 tabular-nums">
                      {distributor.account_number}
                    </TableCell>
                    <TableCell className="py-1.5 whitespace-pre-line text-gray-600">
                      {distributor.manager}
                    </TableCell>
                    <TableCell className="py-1.5 whitespace-pre-line text-gray-600">
                      {distributor.email}
                    </TableCell>
                    <TableCell className="py-1.5 whitespace-pre-line text-gray-600 tabular-nums">
                      {distributor.phone}
                    </TableCell>
                    <TableCell className="py-1.5 text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`${distributor.name} 수정`}
                        onClick={() => setDialog({ type: 'edit', distributor })}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-gray-400 hover:bg-red-50 hover:text-red-500"
                        aria-label={`${distributor.name} 삭제`}
                        onClick={() => setDialog({ type: 'delete', distributor })}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </QueryState>

      {(dialog?.type === 'create' || dialog?.type === 'edit') && (
        <DistributorDialog
          distributor={dialog.type === 'edit' ? dialog.distributor : undefined}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          open
          title="배급사를 삭제하시겠습니까?"
          description={`'${dialog.distributor.name}'의 계좌와 담당자 정보가 함께 삭제되며 되돌릴 수 없습니다.`}
          confirmLabel="삭제"
          variant="destructive"
          isPending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(dialog.distributor.id, { onSuccess: closeDialog })}
          onCancel={closeDialog}
        />
      )}
    </div>
  );
};

export default DistributorManagement;
