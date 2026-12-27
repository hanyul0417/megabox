import { Plus, Search } from 'lucide-react';
import { useDeferredValue, useState, type ReactNode } from 'react';

import { useFoundItemsQuery, useLostReportsQuery } from '../api/queries';
import { formatShortDate, maskName } from '../model/format';

import FoundDetailDialog from './FoundDetailDialog';
import FoundFormDialog from './FoundFormDialog';
import ReportDetailDialog from './ReportDetailDialog';
import ReportFormDialog from './ReportFormDialog';

import type { FoundItemDTO, LostReportDTO } from '../api/dto';

import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import QueryState from '@/shared/components/ui/QueryState';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import { cn } from '@/shared/lib/utils';

type Tab = 'found' | 'report';

const TABS = [
  { key: 'found', label: '습득물' },
  { key: 'report', label: '분실 접수' },
] as const;

const TEXTS = {
  found: {
    add: '습득물 등록',
    search: '접수번호, 물건, 장소 검색',
    open: '보관 중',
    done: '찾아감',
    empty: '보관 중인 습득물이 없습니다.',
    emptyDone: '찾아간 물건이 없습니다.',
  },
  report: {
    add: '분실 접수하기',
    search: '물건, 고객명, 연락처 검색',
    open: '찾는 중',
    done: '처리 완료',
    empty: '접수된 분실물이 없습니다.',
    emptyDone: '처리가 끝난 접수가 없습니다.',
  },
} as const;

type OpenDialog =
  | { type: 'found-form' | 'found-detail'; found?: FoundItemDTO }
  | { type: 'report-form' | 'report-detail'; report?: LostReportDTO };

interface RowProps {
  title: string;
  sub: string;
  lead?: ReactNode;
  onClick: () => void;
}

const Row = ({ title, sub, lead, onClick }: RowProps) => (
  <li>
    <button
      type="button"
      onClick={onClick}
      className="flex w-full cursor-pointer touch-manipulation items-center gap-3 rounded-lg px-2 py-3 text-left transition-colors hover:bg-gray-50 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none active:bg-gray-100"
    >
      {lead}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold text-gray-900">{title}</span>
        <span className="block truncate text-sm text-gray-500">{sub}</span>
      </span>
    </button>
  </li>
);

/** 출퇴근 화면의 분실물 관리 — 습득물 보관과 고객 분실 접수 */
const LostFoundPanel = () => {
  const [tab, setTab] = useState<Tab>('found');
  const [isDone, setIsDone] = useState(false);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const keyword = useDeferredValue(search.trim());

  const foundQuery = useFoundItemsQuery(isDone, tab === 'found' ? keyword : '');
  const reportsQuery = useLostReportsQuery(isDone, tab === 'report' ? keyword : '');
  const query = tab === 'found' ? foundQuery : reportsQuery;
  const texts = TEXTS[tab];
  const closeDialog = () => setDialog(null);

  const changeTab = (next: Tab) => {
    setTab(next);
    setIsDone(false);
    setSearch('');
  };

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5">
      <h2 className="text-lg font-bold text-gray-900">분실물</h2>
      <SegmentedTabs
        aria-label="분실물 구분"
        className="mt-3"
        items={TABS}
        value={tab}
        onChange={changeTab}
      />
      <Button
        size="lg"
        className="mt-3 w-full"
        onClick={() => setDialog({ type: tab === 'found' ? 'found-form' : 'report-form' })}
      >
        <Plus className="size-5" />
        {texts.add}
      </Button>

      <div className="relative mt-3">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label={texts.search}
          placeholder={texts.search}
          autoComplete="off"
          maxLength={50}
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="mt-3 flex gap-4 border-b border-gray-200" role="group" aria-label="처리 상태">
        {[false, true].map((done) => (
          <button
            key={String(done)}
            type="button"
            aria-pressed={isDone === done}
            onClick={() => setIsDone(done)}
            className={cn(
              '-mb-px min-h-10 cursor-pointer border-b-2 px-0.5 text-sm font-semibold',
              isDone === done
                ? 'border-mega text-mega'
                : 'border-transparent text-gray-500 hover:text-gray-900',
            )}
          >
            {done ? texts.done : texts.open}
          </button>
        ))}
      </div>

      <QueryState query={query}>
        {query.data?.length === 0 ? (
          <p className="py-10 text-center text-[15px] text-gray-500">
            {keyword ? '검색 결과가 없습니다.' : isDone ? texts.emptyDone : texts.empty}
          </p>
        ) : (
          <ul className="-mx-2 mt-1 max-h-[22rem] divide-y divide-gray-100 overflow-y-auto">
            {tab === 'found'
              ? foundQuery.data?.map((found) => (
                  <Row
                    key={found.id}
                    title={found.item}
                    sub={`${formatShortDate(found.found_date)} · ${found.place} · ${found.finder_name}`}
                    lead={
                      <span className="shrink-0 rounded-md bg-mega-secondary/10 px-2 py-1.5 font-mono text-base font-bold tracking-wider text-mega">
                        {found.code}
                      </span>
                    }
                    onClick={() => setDialog({ type: 'found-detail', found })}
                  />
                ))
              : reportsQuery.data?.map((report) => (
                  <Row
                    key={report.id}
                    title={report.item}
                    sub={[
                      formatShortDate(report.lost_date),
                      report.place,
                      maskName(report.customer_name),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    onClick={() => setDialog({ type: 'report-detail', report })}
                  />
                ))}
          </ul>
        )}
      </QueryState>

      {dialog?.type === 'found-form' && (
        <FoundFormDialog found={dialog.found} onClose={closeDialog} />
      )}
      {dialog?.type === 'found-detail' && dialog.found && (
        <FoundDetailDialog
          found={dialog.found}
          onEdit={() => setDialog({ type: 'found-form', found: dialog.found })}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'report-form' && (
        <ReportFormDialog report={dialog.report} onClose={closeDialog} />
      )}
      {dialog?.type === 'report-detail' && dialog.report && (
        <ReportDetailDialog
          report={dialog.report}
          onEdit={() => setDialog({ type: 'report-form', report: dialog.report })}
          onClose={closeDialog}
        />
      )}
    </section>
  );
};

export default LostFoundPanel;
