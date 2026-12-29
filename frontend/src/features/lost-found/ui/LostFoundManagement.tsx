import { differenceInCalendarDays, parseISO } from 'date-fns';
import { useDeferredValue, useState } from 'react';

import { useFoundItemsQuery, useLostReportsQuery } from '../api/queries';
import { formatDateTime } from '../model/format';
import { TABS, TEXTS, type LostFoundTab } from '../model/texts';

import LostFoundDialogs, { type LostFoundDialog } from './LostFoundDialogs';

import type { ReactNode } from 'react';

import QueryState from '@/shared/components/ui/QueryState';
import SearchBox from '@/shared/components/ui/SearchBox';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table';

const KEYWORD_LENGTH = 50;

interface ItemButtonProps {
  children: ReactNode;
  onClick: () => void;
}

const ItemButton = ({ children, onClick }: ItemButtonProps) => (
  <button
    type="button"
    onClick={onClick}
    className="break-anywhere cursor-pointer rounded text-left font-semibold text-gray-900 hover:text-mega hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
  >
    {children}
  </button>
);

const ITEM_CELL = 'min-w-44 whitespace-normal';
const PLACE_CELL = 'min-w-28 whitespace-normal text-gray-600';

/** 관리자용 분실물 조회. 물건을 누르면 출퇴근 화면과 같은 창에서 처리한다 */
const LostFoundManagement = () => {
  const [tab, setTab] = useState<LostFoundTab>('found');
  const [status, setStatus] = useState<'open' | 'done'>('open');
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<LostFoundDialog | null>(null);
  const keyword = useDeferredValue(search.trim().slice(0, KEYWORD_LENGTH));
  const isDone = status === 'done';

  const foundQuery = useFoundItemsQuery(isDone, tab === 'found' ? keyword : '');
  const reportsQuery = useLostReportsQuery(isDone, tab === 'report' ? keyword : '');
  const query = tab === 'found' ? foundQuery : reportsQuery;
  const texts = TEXTS[tab];

  const changeTab = (next: LostFoundTab) => {
    setTab(next);
    setStatus('open');
    setSearch('');
  };

  const foundTable = (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>접수번호</TableHead>
          <TableHead>습득물</TableHead>
          <TableHead>장소</TableHead>
          <TableHead>습득일</TableHead>
          <TableHead>습득자</TableHead>
          {isDone ? (
            <>
              <TableHead>찾아간 시각</TableHead>
              <TableHead>고객</TableHead>
              <TableHead>전달한 직원</TableHead>
            </>
          ) : (
            <TableHead className="text-right">보관 기간</TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {foundQuery.data?.map((found) => (
          <TableRow key={found.id}>
            <TableCell className="font-mono font-bold tracking-wider text-mega">
              {found.code}
            </TableCell>
            <TableCell className={ITEM_CELL}>
              <ItemButton onClick={() => setDialog({ type: 'found-detail', found })}>
                {found.item}
              </ItemButton>
            </TableCell>
            <TableCell className={PLACE_CELL}>{found.place}</TableCell>
            <TableCell className="text-gray-600 tabular-nums">
              {formatDateTime(found.found_date)}
            </TableCell>
            <TableCell className="text-gray-900">{found.finder_name}</TableCell>
            {found.returned_at ? (
              <>
                <TableCell className="text-gray-600 tabular-nums">
                  {formatDateTime(found.returned_at)}
                </TableCell>
                <TableCell className="text-gray-900 tabular-nums">
                  {[found.receiver_name, found.receiver_phone].filter(Boolean).join(' ') || '-'}
                </TableCell>
                <TableCell className="text-gray-900">{found.handler_name}</TableCell>
              </>
            ) : (
              <TableCell className="text-right text-gray-900 tabular-nums">
                {differenceInCalendarDays(new Date(), parseISO(found.found_date))}일
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  const reportTable = (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>분실물</TableHead>
          <TableHead>장소</TableHead>
          <TableHead>분실일</TableHead>
          <TableHead>고객명</TableHead>
          <TableHead>연락처</TableHead>
          {isDone && <TableHead>처리 시각</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {reportsQuery.data?.map((report) => (
          <TableRow key={report.id}>
            <TableCell className={ITEM_CELL}>
              <ItemButton onClick={() => setDialog({ type: 'report-detail', report })}>
                {report.item}
              </ItemButton>
            </TableCell>
            <TableCell className={PLACE_CELL}>{report.place || '-'}</TableCell>
            <TableCell className="text-gray-600 tabular-nums">
              {formatDateTime(report.lost_date)}
            </TableCell>
            <TableCell className="text-gray-900">{report.customer_name}</TableCell>
            <TableCell className="text-gray-900 tabular-nums">{report.phone}</TableCell>
            {isDone && (
              <TableCell className="text-gray-600 tabular-nums">
                {report.resolved_at && formatDateTime(report.resolved_at)}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedTabs
          aria-label="분실물 구분"
          className="w-full sm:w-60"
          items={TABS}
          value={tab}
          onChange={changeTab}
        />
        <SegmentedTabs
          aria-label="처리 상태"
          className="w-full sm:w-60"
          items={[
            { key: 'open', label: texts.open },
            { key: 'done', label: texts.done },
          ]}
          value={status}
          onChange={setStatus}
        />
        <div className="w-full sm:ml-auto sm:w-auto">
          <SearchBox label={texts.search} value={search} onChange={setSearch} />
        </div>
      </div>

      <QueryState query={query}>
        {query.data?.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {keyword ? '검색 결과가 없습니다.' : isDone ? texts.emptyDone : texts.empty}
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200">
            {tab === 'found' ? foundTable : reportTable}
          </div>
        )}
      </QueryState>

      <LostFoundDialogs dialog={dialog} onChange={setDialog} />
    </div>
  );
};

export default LostFoundManagement;
