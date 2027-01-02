import { CalendarDays, History, Inbox } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { KIND_LABELS } from '../model/approval';
import { useApprovals } from '../model/useApprovals';

import ApprovalCalendar from './ApprovalCalendar';
import ApprovalRow from './ApprovalRow';
import RejectDialog from './RejectDialog';

import type { Approval, ApprovalKind } from '../model/approval';

import { Button } from '@/shared/components/ui/button';
import ConfirmDialog from '@/shared/components/ui/confirm-dialog';
import QueryState from '@/shared/components/ui/QueryState';
import SearchBox from '@/shared/components/ui/SearchBox';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import { ADMIN_ROUTES } from '@/shared/constants/routes';
import { cn } from '@/shared/lib/utils';

type View = 'pending' | 'history' | 'calendar';
type Kind = ApprovalKind | 'all';

const KINDS: [Kind, string][] = [
  ['all', '전체'],
  ...(Object.entries(KIND_LABELS) as [ApprovalKind, string][]),
];
const PAGE_SIZE = 30;

const Approvals = () => {
  const { query, approvals, approve, reject, remove, isPending } = useApprovals();
  const [view, setView] = useState<View>('pending');
  const [kind, setKind] = useState<Kind>('all');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [rejecting, setRejecting] = useState<Approval | null>(null);
  const [removing, setRemoving] = useState<Approval | null>(null);

  const pending = approvals.filter(({ status }) => status === 'PENDING');
  const processed = approvals.filter(({ status }) => status !== 'PENDING');
  const source = view === 'pending' ? pending : processed;
  const visible = source.filter(
    (item) =>
      (kind === 'all' || item.kind === kind) &&
      (item.name + item.summary).includes(view === 'history' ? search.trim() : ''),
  );
  // 가입은 처리하면 목록에서 사라져 처리 내역이 없다
  const kinds = view === 'pending' ? KINDS : KINDS.filter(([key]) => key !== 'signup');

  const changeView = (next: View) => {
    setView(next);
    setKind('all');
    setLimit(PAGE_SIZE);
  };

  const renderRemove = (approval: Approval) =>
    approval.kind === 'dayoff' &&
    approval.status === 'APPROVED' && (
      <Button
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={() => setRemoving(approval)}
      >
        휴무 삭제
      </Button>
    );

  const renderList = () => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="신청 종류" className="flex flex-wrap gap-1.5">
          {kinds.map(([key, label]) => {
            const count =
              key === 'all' ? source.length : source.filter((a) => a.kind === key).length;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={kind === key}
                onClick={() => setKind(key)}
                className={cn(
                  'h-9 cursor-pointer rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                  kind === key
                    ? 'border-mega bg-mega-soft text-mega'
                    : 'border-gray-200 text-gray-600 hover:bg-gray-50',
                )}
              >
                {label} <span className="tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
        {view === 'history' && <SearchBox label="이름 검색" value={search} onChange={setSearch} />}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-gray-200 py-16 text-center text-sm text-gray-600">
          {view === 'pending' ? '처리할 신청이 없습니다.' : '조건에 맞는 내역이 없습니다.'}
        </p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
          {visible.slice(0, view === 'pending' ? undefined : limit).map((approval) => (
            <ApprovalRow
              key={approval.key}
              approval={approval}
              showStatus={view === 'history'}
              actions={
                view === 'pending' ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => setRejecting(approval)}
                    >
                      반려
                    </Button>
                    <Button size="sm" disabled={isPending} onClick={() => approve(approval)}>
                      승인
                    </Button>
                  </>
                ) : (
                  renderRemove(approval)
                )
              }
            />
          ))}
        </ul>
      )}

      {view === 'history' && visible.length > limit && (
        <Button variant="outline" className="w-full" onClick={() => setLimit(limit + PAGE_SIZE)}>
          더 보기 ({visible.length - limit}건 남음)
        </Button>
      )}
      {view === 'history' && (
        <p className="text-sm text-gray-600">
          가입 승인과 반려 내역은{' '}
          <Link to={ADMIN_ROUTES.AUDIT_LOGS} className="font-semibold text-mega underline">
            변경 이력
          </Link>
          에서 볼 수 있습니다.
        </p>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <SegmentedTabs
        aria-label="승인 보기"
        className="w-full sm:w-112"
        items={[
          { key: 'pending', label: '대기 중', icon: Inbox, count: pending.length },
          { key: 'history', label: '처리 내역', icon: History },
          { key: 'calendar', label: '달력', icon: CalendarDays },
        ]}
        value={view}
        onChange={changeView}
      />

      <QueryState query={query}>
        {view === 'calendar' ? (
          <ApprovalCalendar approvals={approvals} renderActions={renderRemove} />
        ) : (
          renderList()
        )}
      </QueryState>

      {rejecting && (
        <RejectDialog
          approval={rejecting}
          isPending={isPending}
          onConfirm={(reason) => reject(rejecting, reason, () => setRejecting(null))}
          onClose={() => setRejecting(null)}
        />
      )}
      {removing && (
        <ConfirmDialog
          open
          title="승인한 휴무를 삭제하시겠습니까?"
          description={`${removing.name} ${removing.summary} 휴무가 삭제되고 직원에게 알림이 갑니다. 되돌릴 수 없습니다.`}
          confirmLabel="삭제"
          variant="destructive"
          isPending={isPending}
          onConfirm={() => remove(removing.id, () => setRemoving(null))}
          onCancel={() => setRemoving(null)}
        />
      )}
    </div>
  );
};

export default Approvals;
