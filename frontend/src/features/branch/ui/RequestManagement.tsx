import { MessageSquare, Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';

import { useDevRequestsQuery } from '../api/queries';
import { formatDay, KIND_LABELS } from '../model/request';

import RequestDetail from './RequestDetail';
import RequestFormDialog from './RequestFormDialog';
import StatusBadge from './StatusBadge';

import { Button } from '@/shared/components/ui/button';
import QueryState from '@/shared/components/ui/QueryState';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';

const TABS = [
  { key: 'open', label: '진행 중' },
  { key: 'closed', label: '완료·반려' },
] as const;

/** 두 지점이 함께 보는 개발의뢰. 알림에서 바로 열 수 있도록 보고 있는 의뢰를 주소(?id=)에 둔다 */
const RequestManagement = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('open');
  const [isCreating, setIsCreating] = useState(false);
  const requestsQuery = useDevRequestsQuery(tab === 'closed');
  const requests = requestsQuery.data ?? [];

  const openId = Number(searchParams.get('id'));
  const open = (id: number) => setSearchParams({ id: String(id) });

  if (Number.isInteger(openId) && openId > 0) {
    return <RequestDetail key={openId} id={openId} onBack={() => setSearchParams({})} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          aria-label="의뢰 상태"
          className="w-full sm:w-60"
          items={TABS}
          value={tab}
          onChange={setTab}
        />
        <Button className="w-full sm:w-auto" onClick={() => setIsCreating(true)}>
          <Plus className="size-4" />
          의뢰하기
        </Button>
      </div>

      <QueryState query={requestsQuery}>
        {requests.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {tab === 'open' ? '진행 중인 의뢰가 없습니다.' : '완료되거나 반려된 의뢰가 없습니다.'}
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200">
            {requests.map((request) => (
              <li key={request.id}>
                <button
                  type="button"
                  onClick={() => open(request.id)}
                  className="flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left text-sm transition-colors hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:outline-none"
                >
                  <span className="w-16 shrink-0">
                    <StatusBadge status={request.status} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      {request.urgency === 'urgent' && (
                        <span className="shrink-0 text-xs font-bold text-danger">긴급</span>
                      )}
                      <span className="truncate font-semibold text-gray-900">{request.title}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-gray-500">
                      {[
                        `${request.branch} · ${request.author_name}`,
                        KIND_LABELS[request.kind],
                        request.screen,
                        formatDay(request.created_at),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  {request.unread > 0 && (
                    <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-mega-secondary tabular-nums">
                      <MessageSquare aria-hidden className="size-3.5" />
                      <span className="sr-only">읽지 않은 댓글</span>
                      {request.unread}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </QueryState>

      {isCreating && <RequestFormDialog onClose={() => setIsCreating(false)} onSaved={open} />}
    </div>
  );
};

export default RequestManagement;
