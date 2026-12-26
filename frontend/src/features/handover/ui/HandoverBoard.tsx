import { addMonths, addWeeks } from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight, List, Pencil } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { useHandoverAdminsQuery, useHandoversQuery } from '../api/queries';
import { createAuthorColors } from '../model/authorColors';
import {
  getPeriodLabel,
  getVisibleDays,
  groupByDate,
  parseKey,
  toKey,
  type HandoverView,
} from '../model/calendar';

import HandoverForm from './HandoverForm';
import HandoverMonth from './HandoverMonth';
import HandoverWeek from './HandoverWeek';

import { Button } from '@/shared/components/ui/button';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import { Spinner } from '@/shared/components/ui/spinner';
import { cn } from '@/shared/lib/utils';
import { useAuthStore } from '@/shared/model/authStore';

const VIEWS = [
  { key: 'week', label: '주간', icon: List },
  { key: 'month', label: '월간', icon: CalendarDays },
] as const;

/**
 * 보고 있는 위치는 주소에 담는다 (뒤로 가기, 알림 링크 지원)
 * - view=month : 월간 달력
 * - date       : 보고 있는 주·월에 속한 날짜 (없으면 오늘)
 * - day        : 주간에서 하루만 볼 때의 날짜
 * - note       : 강조할 글 (알림에서 들어온 경우)
 */
const HandoverBoard = () => {
  const [params, setParams] = useSearchParams();
  /** 좁은 화면에서만 쓰는 값 — 넓은 화면에서는 작성 칸이 항상 보인다 */
  const [isFormOpen, setIsFormOpen] = useState(false);
  const view: HandoverView = params.get('view') === 'month' ? 'month' : 'week';
  const selectedDay = view === 'week' ? parseKey(params.get('day')) : null;
  const today = new Date();
  const anchor = selectedDay ?? parseKey(params.get('date')) ?? today;
  const focusedNoteId = Number(params.get('note')) || null;

  const days = getVisibleDays(view, anchor);
  const {
    data: notes = [],
    isLoading,
    isError,
    refetch,
  } = useHandoversQuery(toKey(days[0]), toKey(days[days.length - 1]));
  const { data: admins = [] } = useHandoverAdminsQuery();
  const myId = useAuthStore((state) => state.user?.id);

  const notesByDate = useMemo(() => groupByDate(notes), [notes]);
  const getColor = useMemo(() => createAuthorColors(admins), [admins]);

  const goTo = (nextView: HandoverView, date: Date) =>
    setParams({ ...(nextView === 'month' && { view: 'month' }), date: toKey(date) });
  const goToDay = (key: string | null) =>
    key === null ? goTo('week', anchor) : setParams({ day: key });
  const move = (step: 1 | -1) =>
    goTo(view, view === 'week' ? addWeeks(anchor, step) : addMonths(anchor, step));

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex justify-center py-20">
          <Spinner />
        </div>
      );
    }
    if (isError) {
      return (
        <div className="flex flex-col items-center gap-3 py-20 text-sm text-muted-foreground">
          인수인계를 불러오지 못했습니다.
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            다시 시도
          </Button>
        </div>
      );
    }
    return view === 'month' ? (
      <HandoverMonth
        month={anchor}
        days={days}
        notesByDate={notesByDate}
        onSelect={goToDay}
        getColor={getColor}
      />
    ) : (
      <HandoverWeek
        days={days}
        notesByDate={notesByDate}
        selectedKey={selectedDay && toKey(selectedDay)}
        onSelect={goToDay}
        admins={admins}
        getColor={getColor}
        myId={myId}
        focusedNoteId={focusedNoteId}
      />
    );
  };

  const legend = (
    <ul aria-label="작성자 색상" className="flex flex-wrap gap-x-4 gap-y-2">
      {admins.map((admin) => (
        <li key={admin.id} className="flex items-center gap-1.5 text-xs text-gray-600">
          <span
            style={{ backgroundColor: getColor(admin.id).solid }}
            className="size-2.5 rounded-full"
          />
          {admin.name}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" onClick={() => move(-1)} aria-label="이전">
            <ChevronLeft className="size-5" />
          </Button>
          <p
            aria-live="polite"
            className="text-base font-bold text-gray-900 tabular-nums sm:text-lg"
          >
            {getPeriodLabel(view, anchor)}
          </p>
          <Button variant="ghost" size="icon-sm" onClick={() => move(1)} aria-label="다음">
            <ChevronRight className="size-5" />
          </Button>
          <Button variant="outline" size="sm" className="ml-1" onClick={() => goTo(view, today)}>
            오늘
          </Button>
        </div>
        <SegmentedTabs
          aria-label="보기 방식"
          className="w-full sm:w-56"
          items={VIEWS}
          value={view}
          onChange={(next) => goTo(next, anchor)}
        />
      </div>

      {view === 'month' ? (
        <>
          {legend}
          {renderContent()}
        </>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          {!isFormOpen && (
            <Button className="lg:hidden" onClick={() => setIsFormOpen(true)}>
              <Pencil className="size-4" />
              인수인계 작성
            </Button>
          )}
          <aside
            className={cn(
              'space-y-5 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 lg:sticky lg:top-6 lg:order-last lg:block',
              !isFormOpen && 'hidden',
            )}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">인수인계 작성</h2>
              <Button
                variant="ghost"
                size="sm"
                className="-my-2 lg:hidden"
                onClick={() => setIsFormOpen(false)}
              >
                접기
              </Button>
            </div>
            <HandoverForm
              defaultDate={toKey(selectedDay ?? today)}
              onSaved={(date) => {
                setIsFormOpen(false);
                goToDay(date);
              }}
            />
            <div className="hidden border-t border-gray-100 pt-4 lg:block">{legend}</div>
          </aside>
          <div className="min-w-0">{renderContent()}</div>
        </div>
      )}
    </div>
  );
};

export default HandoverBoard;
