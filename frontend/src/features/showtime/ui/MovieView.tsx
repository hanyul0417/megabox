import { Clock3 } from 'lucide-react';
import { useMemo } from 'react';

import { showStatus, toMinutes } from '../model/time';

import { Poster, RatingBadge, ShowChip } from './ShowCards';

import type { ShowItemDTO } from '../api/dto';

interface MovieGroup {
  movieNo: string;
  first: ShowItemDTO;
  rows: { key: string; screenName: string; playKind: string; shows: ShowItemDTO[] }[];
  total: number;
}

function groupByMovie(shows: ShowItemDTO[]): MovieGroup[] {
  const map = new Map<string, MovieGroup>();
  for (const show of shows) {
    let group = map.get(show.movie_no);
    if (!group) {
      group = { movieNo: show.movie_no, first: show, rows: [], total: 0 };
      map.set(show.movie_no, group);
    }
    const key = `${show.screen_no}|${show.play_kind}`;
    let row = group.rows.find((r) => r.key === key);
    if (!row) {
      row = { key, screenName: show.screen_name, playKind: show.play_kind, shows: [] };
      group.rows.push(row);
    }
    row.shows.push(show);
    group.total += 1;
  }
  const groups = [...map.values()];
  for (const g of groups) {
    g.rows.sort((a, b) => a.key.localeCompare(b.key));
    g.rows.forEach((r) => r.shows.sort((a, b) => toMinutes(a.start) - toMinutes(b.start)));
  }
  // 회차가 많은 영화부터
  return groups.sort(
    (a, b) => b.total - a.total || a.first.movie_name.localeCompare(b.first.movie_name),
  );
}

export function MovieView({
  shows,
  nowMinutes,
}: {
  shows: ShowItemDTO[];
  nowMinutes: number | null;
}) {
  const groups = useMemo(() => groupByMovie(shows), [shows]);

  return (
    <div className="flex flex-col gap-3">
      {groups.map((g) => (
        <section
          key={g.movieNo}
          className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs"
        >
          <header className="mb-3 flex gap-3">
            <Poster
              url={g.first.poster_url}
              alt={g.first.movie_name}
              className="h-[72px] w-[52px] shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <RatingBadge show={g.first} />
                <h3 className="truncate text-[15px] font-bold text-gray-900">
                  {g.first.movie_name}
                </h3>
              </div>
              <p className="mt-1 flex items-center gap-2 text-xs text-gray-500">
                {g.first.runtime && (
                  <span className="inline-flex items-center gap-1">
                    <Clock3 className="size-3" />
                    {g.first.runtime}분
                  </span>
                )}
                <span>{g.total}회 상영</span>
              </p>
            </div>
          </header>

          <div className="flex flex-col gap-3">
            {g.rows.map((row) => (
              <div key={row.key}>
                <p className="mb-1.5 text-xs font-semibold text-gray-600">
                  {row.screenName}
                  <span className="ml-1.5 font-normal text-gray-400">{row.playKind}</span>
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                  {row.shows.map((show) => (
                    <ShowChip
                      key={show.schedule_no}
                      show={show}
                      status={showStatus(show, nowMinutes)}
                      nowMinutes={nowMinutes}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
