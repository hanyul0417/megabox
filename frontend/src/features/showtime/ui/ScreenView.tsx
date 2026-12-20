import { useMemo } from 'react';

import { progressPercent, seatTone, showStatus, toMinutes } from '../model/time';

import { Clock, RatingBadge } from './ShowCards';

import type { ShowItemDTO } from '../api/dto';

import { cn } from '@/shared/lib/utils';

interface ScreenGroup {
  screenNo: string;
  screenName: string;
  totalSeats: number;
  shows: ShowItemDTO[];
}

function groupByScreen(shows: ShowItemDTO[]): ScreenGroup[] {
  const map = new Map<string, ScreenGroup>();
  for (const show of shows) {
    let group = map.get(show.screen_no);
    if (!group) {
      group = {
        screenNo: show.screen_no,
        screenName: show.screen_name,
        totalSeats: show.total_seats,
        shows: [],
      };
      map.set(show.screen_no, group);
    }
    group.shows.push(show);
  }
  const groups = [...map.values()].sort((a, b) => a.screenNo.localeCompare(b.screenNo));
  groups.forEach((g) => g.shows.sort((a, b) => toMinutes(a.start) - toMinutes(b.start)));
  return groups;
}

/** 상영관별 — 회차 사이 쉬는 시간(청소·입장 준비)도 함께 보여준다 */
export function ScreenView({
  shows,
  nowMinutes,
}: {
  shows: ShowItemDTO[];
  nowMinutes: number | null;
}) {
  const groups = useMemo(() => groupByScreen(shows), [shows]);

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {groups.map((g) => (
        <section
          key={g.screenNo}
          className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs"
        >
          <header className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="truncate text-[15px] font-bold text-gray-900">{g.screenName}</h3>
            <span className="shrink-0 text-xs text-gray-400">
              {g.totalSeats}석 · {g.shows.length}회
            </span>
          </header>

          <ol className="flex flex-col">
            {g.shows.map((show, idx) => {
              const status = showStatus(show, nowMinutes);
              const prev = idx > 0 ? g.shows[idx - 1] : null;
              const gap = prev ? toMinutes(show.start) - toMinutes(prev.end) : null;
              return (
                <li key={show.schedule_no}>
                  {gap !== null && (
                    <div className="flex items-center gap-2 py-1 pl-[60px] text-[10px] text-gray-400">
                      <span className="h-px flex-1 border-t border-dashed border-gray-200" />
                      {gap > 0
                        ? `쉬는 시간 ${gap}분`
                        : gap === 0
                          ? '쉬는 시간 없음'
                          : `${-gap}분 겹침`}
                      <span className="h-px flex-1 border-t border-dashed border-gray-200" />
                    </div>
                  )}
                  <div
                    className={cn(
                      'relative flex items-center gap-3 overflow-hidden rounded-xl px-2.5 py-2',
                      status === 'ended' && 'opacity-45',
                      status === 'playing' && 'bg-mega-secondary/5 ring-1 ring-mega-secondary/30',
                    )}
                  >
                    <div className="w-[52px] shrink-0 text-right leading-tight tabular-nums">
                      <Clock value={show.start} className="block text-sm font-bold text-gray-900" />
                      <Clock value={show.end} className="block text-[11px] text-gray-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <RatingBadge show={show} className="size-4 text-[9px]" />
                        <span className="truncate text-sm font-medium text-gray-800">
                          {show.movie_name}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-gray-400">{show.play_kind}</p>
                    </div>
                    <div className="shrink-0 text-right text-[11px] leading-tight">
                      <span
                        className={cn(
                          'block tabular-nums',
                          seatTone(show.rest_seats, show.total_seats),
                        )}
                      >
                        {show.rest_seats === 0 ? '매진' : `잔여 ${show.rest_seats}`}
                      </span>
                      {status === 'playing' && (
                        <span className="block font-semibold text-mega-secondary">상영중</span>
                      )}
                    </div>
                    {status === 'playing' && nowMinutes !== null && (
                      <div className="absolute inset-x-0 bottom-0 h-0.5 bg-mega-secondary/15">
                        <div
                          className="h-full bg-mega-secondary"
                          style={{ width: `${progressPercent(show, nowMinutes)}%` }}
                        />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
