import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';

import { useDeleteDevRequestMutation, useDevRequestQuery } from '../api/queries';
import { formatDay, formatTime, KIND_LABELS, URGENCY_LABELS } from '../model/request';

import FileView from './FileView';
import RequestComments from './RequestComments';
import RequestFormDialog from './RequestFormDialog';
import StatusBadge from './StatusBadge';
import StatusDialog from './StatusDialog';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import QueryState from '@/shared/components/ui/QueryState';

interface RequestDetailProps {
  id: number;
  onBack: () => void;
}

const RequestDetail = ({ id, onBack }: RequestDetailProps) => {
  const [dialog, setDialog] = useState<'edit' | 'status' | 'delete' | null>(null);
  const requestQuery = useDevRequestQuery(id);
  const deleteMutation = useDeleteDevRequestMutation();
  const closeDialog = () => setDialog(null);
  const request = requestQuery.data;

  const details = request && [
    ['의뢰', `${request.branch} · ${request.author_name}`],
    ['등록', formatTime(request.created_at)],
    ['종류', KIND_LABELS[request.kind]],
    ['급한 정도', URGENCY_LABELS[request.urgency]],
    ['관련 화면', request.screen || '-'],
    ['희망 날짜', request.desired_date ? formatDay(request.desired_date) : '-'],
    ['완료 예정일', request.due_date ? formatDay(request.due_date) : '-'],
  ];

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2">
        <ArrowLeft className="size-4" />
        목록
      </Button>
      <QueryState query={requestQuery}>
        {request && details && (
          <div className="space-y-6">
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-2">
                <StatusBadge status={request.status} />
                <h2 className="break-anywhere text-xl font-bold text-gray-900">{request.title}</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {request.can_edit && (
                  <>
                    <Button variant="outline" size="sm" onClick={() => setDialog('delete')}>
                      삭제
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setDialog('edit')}>
                      수정
                    </Button>
                  </>
                )}
                {request.can_change_status && (
                  <Button size="sm" onClick={() => setDialog('status')}>
                    상태 변경
                  </Button>
                )}
              </div>
            </header>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-gray-50 p-4 text-sm sm:grid-cols-4">
              {details.map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-xs text-gray-500">{label}</dt>
                  <dd className="break-anywhere mt-0.5 text-gray-900">{value}</dd>
                </div>
              ))}
            </dl>

            {request.status_reason && (
              <p className="break-anywhere rounded-xl bg-warning-bg px-4 py-3 text-sm whitespace-pre-wrap text-gray-900">
                <span className="mr-2 font-semibold">사유</span>
                {request.status_reason}
              </p>
            )}

            <p className="break-anywhere text-sm leading-relaxed whitespace-pre-wrap text-gray-900">
              {request.content}
            </p>
            {request.files.length > 0 && (
              <ul className="flex flex-wrap items-start gap-2">
                {request.files.map((file) => (
                  <li key={file.id} className="max-w-full">
                    <FileView file={file} />
                  </li>
                ))}
              </ul>
            )}

            <div className="border-t border-gray-200 pt-5">
              <RequestComments requestId={id} />
            </div>

            {dialog === 'edit' && <RequestFormDialog request={request} onClose={closeDialog} />}
            {dialog === 'status' && <StatusDialog request={request} onClose={closeDialog} />}
            <ConfirmDialog
              open={dialog === 'delete'}
              title="의뢰를 삭제하시겠습니까?"
              description="댓글과 첨부파일도 함께 삭제되며 되돌릴 수 없습니다."
              confirmLabel="삭제"
              variant="destructive"
              isPending={deleteMutation.isPending}
              onConfirm={() => deleteMutation.mutate(id, { onSuccess: onBack })}
              onCancel={closeDialog}
            />
          </div>
        )}
      </QueryState>
    </div>
  );
};

export default RequestDetail;
