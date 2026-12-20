import {
  AlertTriangle,
  Clapperboard,
  ExternalLink,
  LayoutList,
  MonitorPlay,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { useShowtimesQuery } from '../api/queries';
import { formatDateShort, showStatus, todayKey, toMinutes } from '../model/time';

import { MovieView } from './MovieView';
import { ScreenView } from './ScreenView';
import { Clock } from './ShowCards';

import type { ShowItemDTO, ShowtimeDateDTO } from '../api/dto';

import { cn } from '@/shared/lib/utils';

type ViewMode = 'screen' | 'movie';
const VIEW_STORAGE_KEY = 'showtime-view';

/** 1분마다 갱신되는 현재 시각(분) */
function useNowMinutes(): { minutes: number; dateKey: string } {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return { minutes: now.getHours() * 60 + now.getMinutes(), dateKey: todayKey(now) };
}

function DateChip({
  date,
  active,
  onClick,
}: {
  date: ShowtimeDateDTO;
  active: boolean;
  onClick: () => void;
}) {
  const red = date.is_weekend || !!date.holiday_name;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!date.has_schedule}
      title={date.holiday_name ?? undefined}
      className={cn(
        'flex min-w-[56px] shrink-0 flex-col items-center rounded-xl border px-2.5 py-1.5 transition-colors disabled:opacity-35',
        active
          ? 'border-mega bg-mega text-white'
          : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300',
      )}
    >
      <span
        className={cn('text-[11px]', !active && red && 'text-red-500', active && 'text-white/80')}
      >
        {date.label}
      </span>
      <span className="text-sm font-bold tabular-nums">{formatDateShort(date.date)}</span>
    </button>
  );
}

/** 오늘 시간표 상단 요약 — 지금 상영 중인 관, 다음 시작·종료 */
function NowSummary({ shows, nowMinutes }: { shows: ShowItemDTO[]; nowMinutes: number }) {
  const playing = shows.filter((s) => showStatus(s, nowMinutes) === 'playing');
  const nextStart = shows
    .filter((s) => toMinutes(s.start) > nowMinutes)
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start))[0];
  const nextEnd = [...playing].sort((a, b) => toMinutes(a.end) - toMinutes(b.end))[0];
  const screenLabel = (s: ShowItemDTO) => s.screen_name.split(/[[\s]/)[0];

  return (
    <div className="grid grid-cols-3 gap-2">
      <div className="rounded-xl border border-gray-200 bg-white px-3 py-2.5">
        <p className="text-[11px] text-gray-500">지금 상영중</p>
        <p className="mt-0.5 text-lg font-bold text-mega-secondary">
          {playing.length}
          <span className="ml-0.5 text-xs font-medium text-gray-500">개 관</span>
        </p>
      </div>
      <div className="rounded-xl border border-gray-200 bg-white px-3 py-2.5">
        <p className="text-[11px] text-gray-500">다음 시작</p>
        {nextStart ? (
          <>
            <Clock
              value={nextStart.start}
              className="mt-0.5 block text-lg font-bold text-gray-900 tabular-nums"
            />
            <p className="truncate text-[11px] text-gray-500">
              {screenLabel(nextStart)} · {nextStart.movie_name}
            </p>
          </>
        ) : (
          <p className="mt-1 text-sm text-gray-400">없음</p>
        )}
      </div>
      <div className="rounded-xl border border-gray-200 bg-white px-3 py-2.5">
        <p className="text-[11px] text-gray-500">다음 종료</p>
        {nextEnd ? (
          <>
            <Clock
              value={nextEnd.end}
              className="mt-0.5 block text-lg font-bold text-gray-900 tabular-nums"
            />
            <p className="truncate text-[11px] text-gray-500">
              {screenLabel(nextEnd)} · {nextEnd.movie_name}
            </p>
          </>
        ) : (
          <p className="mt-1 text-sm text-gray-400">없음</p>
        )}
      </div>
    </div>
  );
}

export function ShowtimeBoard() {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>(() =>
    localStorage.getItem(VIEW_STORAGE_KEY) === 'screen' ? 'screen' : 'movie',
  );
  const { data, isLoading, isError, isFetching, refetch } = useShowtimesQuery(selectedDate);
  const now = useNowMinutes();

  const changeView = (mode: ViewMode) => {
    setView(mode);
    localStorage.setItem(VIEW_STORAGE_KEY, mode);
  };

  const isToday = data?.play_date === now.dateKey;
  const nowMinutes = isToday ? now.minutes : null;
  const shows = useMemo(() => data?.shows ?? [], [data]);
  const fetchedAt = data ? new Date(data.fetched_at) : null;

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        <div className="h-14 animate-pulse rounded-xl bg-gray-100" />
        <div className="h-48 animate-pulse rounded-2xl bg-gray-100" />
        <div className="h-48 animate-pulse rounded-2xl bg-gray-100" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-200 bg-white py-12 text-center">
        <AlertTriangle className="size-8 text-amber-500" />
        <p className="text-sm text-gray-600">메가박스 상영시간표를 불러오지 못했습니다.</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
        >
          다시 시도
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* 지점 · 갱신 시각 */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Clapperboard className="size-4 shrink-0 text-mega" />
          <span className="truncate text-sm font-semibold text-gray-800">
            메가박스 {data.branch_name}
          </span>
          <a
            href={`https://www.megabox.co.kr/theater/time?brchNo=${data.branch_no}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-0.5 text-[11px] text-gray-400 hover:text-gray-600"
          >
            원본
            <ExternalLink className="size-3" />
          </a>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex shrink-0 items-center gap-1 text-[11px] text-gray-400 hover:text-gray-600 disabled:opacity-60"
        >
          <RefreshCw className={cn('size-3', isFetching && 'animate-spin')} />
          {fetchedAt &&
            `${String(fetchedAt.getHours()).padStart(2, '0')}:${String(fetchedAt.getMinutes()).padStart(2, '0')} 기준`}
        </button>
      </div>

      {data.is_stale && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
          <AlertTriangle className="size-3.5 shrink-0" />
          메가박스 사이트에 연결되지 않아 마지막으로 불러온 시간표를 보여주고 있습니다.
        </div>
      )}

      {/* 날짜 선택 */}
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {data.dates.map((d) => (
          <DateChip
            key={d.date}
            date={d}
            active={d.date === data.play_date}
            onClick={() => setSelectedDate(d.date === now.dateKey ? null : d.date)}
          />
        ))}
      </div>

      {isToday && shows.length > 0 && <NowSummary shows={shows} nowMinutes={now.minutes} />}

      {/* 보기 전환 */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-500">총 {shows.length}회 상영</span>
        <div className="flex rounded-lg border border-gray-200 bg-white p-0.5">
          {(
            [
              { key: 'movie', label: '영화별', Icon: LayoutList },
              { key: 'screen', label: '상영관별', Icon: MonitorPlay },
            ] as const
          ).map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => changeView(key)}
              aria-pressed={view === key}
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                view === key ? 'bg-mega text-white' : 'text-gray-500 hover:text-gray-800',
              )}
            >
              <Icon className="size-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {shows.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white py-12 text-center text-sm text-gray-500">
          이 날은 등록된 상영 일정이 없습니다.
        </div>
      ) : view === 'screen' ? (
        <ScreenView shows={shows} nowMinutes={nowMinutes} />
      ) : (
        <MovieView shows={shows} nowMinutes={nowMinutes} />
      )}
    </div>
  );
}
