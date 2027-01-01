import { Printer } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';

import { useMovieDurationsQuery, useUploadShowsMutation } from '../api/queries';
import { applyDurations } from '../model/endTime';

import EndTimeBar from './EndTimeBar';
import { PagePreview, PrintPages, type PagePrintProps } from './PagePrint';
import { buildCustomerPages, buildTimetablePages, PAPER_SETTINGS } from './printouts';
import ShowFileFrame from './ShowFileFrame';
import { useUsherPrintout } from './useUsherPrintout';
import UsherMovieForm from './UsherMovieForm';

import { Button } from '@/shared/components/ui/button';
import QueryState from '@/shared/components/ui/QueryState';
import { cn } from '@/shared/lib/utils';

type PrintKey = keyof typeof PAPER_SETTINGS;

interface PrintAllProps {
  /** 대시보드용 — 큰 미리보기를 빼고, 시간 입력은 필요할 때만 보여준다 */
  compact?: boolean;
}

/**
 * 상영시간표 엑셀 하나로 출력물 3가지를 만든다.
 * 인쇄 창 하나에서는 용지 크기를 섞을 수 없어(타임테이블만 A3) 출력 버튼을 따로 둔다.
 */
const PrintAll = ({ compact = false }: PrintAllProps) => {
  const [selected, setSelected] = useState<PrintKey>('usher');
  const [printing, setPrinting] = useState<PrintKey | null>(null);
  const [printed, setPrinted] = useState<ReadonlySet<PrintKey>>(new Set());
  const uploadMutation = useUploadShowsMutation();
  const durationsQuery = useMovieDurationsQuery();
  const durations = useMemo(
    () => new Map(durationsQuery.data?.map(({ title, minutes }) => [title, minutes])),
    [durationsQuery.data],
  );
  // 수정한 종료시간을 받기 전에는 출력물을 만들지 않는다
  const excelShows = durationsQuery.isLoading ? undefined : uploadMutation.data;
  const shows = useMemo(
    () => excelShows && applyDurations(excelShows, durations),
    [excelShows, durations],
  );
  const usher = useUsherPrintout(shows);
  const timetablePages = useMemo(() => buildTimetablePages(shows ?? []), [shows]);
  const customerPages = useMemo(() => buildCustomerPages(shows ?? []), [shows]);

  useEffect(() => {
    const finish = () => setPrinting(null);
    window.addEventListener('afterprint', finish);
    return () => window.removeEventListener('afterprint', finish);
  }, []);

  const jobs: (PagePrintProps & { key: PrintKey; label: string })[] = [
    { key: 'usher', label: '어셔 스케줄', ...PAPER_SETTINGS.usher, pages: usher.pages },
    { key: 'timetable', label: '상영시간표', ...PAPER_SETTINGS.timetable, pages: timetablePages },
    { key: 'customer', label: '타임테이블', ...PAPER_SETTINGS.customer, pages: customerPages },
  ];
  const selectedJob = jobs.find(({ key }) => key === selected)!;
  const printingJob = jobs.find(({ key }) => key === printing);

  const print = (key: PrintKey) => {
    // 고른 출력물이 화면에 들어간 뒤에 인쇄 창을 연다
    flushSync(() => setPrinting(key));
    window.print();
    setPrinted((prev) => new Set(prev).add(key));
  };

  const movieForm = (
    <QueryState query={usher.moviesQuery}>
      <UsherMovieForm {...usher.formProps} />
    </QueryState>
  );

  return (
    <ShowFileFrame
      compact={compact}
      fileName={shows && uploadMutation.variables?.name}
      isPending={uploadMutation.isPending || (uploadMutation.isSuccess && durationsQuery.isLoading)}
      onSelect={(file) => {
        usher.resetDrafts();
        setPrinted(new Set());
        uploadMutation.mutate(file);
      }}
    >
      {excelShows && (
        <EndTimeBar
          shows={excelShows}
          durations={durations}
          isError={durationsQuery.isLoadingError}
          onRetry={() => void durationsQuery.refetch()}
        />
      )}
      <ol className="grid gap-4 sm:grid-cols-3">
        {jobs.map(({ key, label, paper, orientation, copies, pages }) => {
          const isReady = pages.length > 0;
          const isSelected = !compact && key === selected;
          return (
            <li
              key={key}
              className={cn(
                'flex min-w-0 flex-col gap-3 rounded-xl border border-gray-200 p-3',
                isSelected && 'border-mega-secondary ring-1 ring-mega-secondary',
              )}
            >
              <div className="relative">
                {/* 첫 장만 보이지만 모두 그려 둔다 — 인쇄 전에 글꼴이 준비된다 */}
                <div
                  aria-hidden
                  className="aspect-[297/210] overflow-hidden rounded-lg bg-gray-100"
                >
                  {isReady ? (
                    <div className={cn(orientation === 'portrait' && 'mx-auto w-1/2')}>
                      <PagePreview orientation={orientation} copies={copies} pages={pages} />
                    </div>
                  ) : (
                    <p className="flex h-full items-center justify-center px-3 text-center text-xs text-gray-500">
                      마이너스 시간 입력 필요
                    </p>
                  )}
                </div>
                {!compact && (
                  <button
                    type="button"
                    aria-label={`${label} 크게 보기`}
                    aria-pressed={isSelected}
                    onClick={() => setSelected(key)}
                    className="absolute inset-0 cursor-pointer rounded-lg focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <p className="text-sm font-semibold text-gray-900">{label}</p>
                <p
                  className={cn(
                    'text-xs tabular-nums',
                    paper === 'A3' ? 'font-bold text-danger' : 'text-gray-500',
                  )}
                >
                  {paper} 용지{isReady && ` ${pages.length}장`}
                </p>
              </div>
              <Button
                variant={printed.has(key) ? 'outline' : 'default'}
                disabled={!isReady}
                aria-label={`${label} ${printed.has(key) ? '다시 출력' : '출력'}`}
                onClick={() => print(key)}
              >
                <Printer className="size-4" />
                {printed.has(key) ? '다시 출력' : '출력'}
              </Button>
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-gray-500">
        타임테이블은 인쇄 창에서 용지 크기가 A3인지 확인해 주세요.
      </p>

      {compact
        ? !usher.isReady && movieForm
        : (selected === 'usher' || !usher.isReady) && (
            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
              {movieForm}
              <PagePreview {...selectedJob} />
            </div>
          )}
      {!compact && selected !== 'usher' && usher.isReady && <PagePreview {...selectedJob} />}

      {printingJob && <PrintPages {...printingJob} />}
    </ShowFileFrame>
  );
};

export default PrintAll;
