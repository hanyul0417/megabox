import { Plus, Search } from 'lucide-react';
import { useDeferredValue, useState, type ReactNode } from 'react';

import { useFoundItemsQuery, useLostReportsQuery } from '../api/queries';
import { formatShortDate, maskName } from '../model/format';
import { TABS, TEXTS, type LostFoundTab } from '../model/texts';

import LostFoundDialogs, { type LostFoundDialog } from './LostFoundDialogs';

import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import QueryState from '@/shared/components/ui/QueryState';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import { cn } from '@/shared/lib/utils';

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
  const [tab, setTab] = useState<LostFoundTab>('found');
  const [isDone, setIsDone] = useState(false);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<LostFoundDialog | null>(null);
  const keyword = useDeferredValue(search.trim());

  const foundQuery = useFoundItemsQuery(isDone, tab === 'found' ? keyword : '');
  const reportsQuery = useLostReportsQuery(isDone, tab === 'report' ? keyword : '');
  const query = tab === 'found' ? foundQuery : reportsQuery;
  const texts = TEXTS[tab];

  const changeTab = (next: LostFoundTab) => {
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

      <LostFoundDialogs dialog={dialog} onChange={setDialog} />
    </section>
  );
};

export default LostFoundPanel;
