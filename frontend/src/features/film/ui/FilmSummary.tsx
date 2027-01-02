import { useState } from 'react';

import { useFilmsQuery } from '../api/queries';
import { formatKdmTime, getKdmStatus } from '../model/film';
import { isOnDashboard } from '../model/settlement';

import FilmDialog from './FilmDialog';
import HallChips from './HallChips';
import KdmBadge from './KdmBadge';
import SettlementDialog from './SettlementDialog';
import WeeklyTag from './WeeklyTag';

import type { FilmDTO } from '../api/dto';

import QueryState from '@/shared/components/ui/QueryState';

/** 대시보드용 — 영화별 전송 현황과 KDM 만료를 한 줄씩 보여준다. 누르면 그 자리에서 수정한다 */
const FilmSummary = () => {
  const [editing, setEditing] = useState<FilmDTO | null>(null);
  const [settlingId, setSettlingId] = useState<number | null>(null);
  const filmsQuery = useFilmsQuery();
  const {
    films: allFilms = [],
    hall_count: hallCount = 0,
    distributors = [],
  } = filmsQuery.data ?? {};
  const films = allFilms.filter(isOnDashboard);
  const settling = allFilms.find(({ id }) => id === settlingId);
  const now = new Date();

  return (
    <QueryState query={filmsQuery}>
      {films.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">등록된 영화가 없습니다.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {films.map((film) => (
            <li
              key={film.id}
              className="relative flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm transition-colors focus-within:bg-gray-50 hover:bg-gray-50 sm:flex-nowrap sm:px-6"
            >
              <span className="w-16 shrink-0 text-gray-500 tabular-nums">
                {film.release_date?.slice(2).replaceAll('-', '.') ?? '미정'}
              </span>
              <div className="flex min-w-0 grow basis-[calc(100%-11rem)] items-center gap-2 sm:basis-0">
                {/* after: 줄 전체를 누를 수 있게 버튼 영역을 넓힌다 */}
                <button
                  type="button"
                  aria-label={`${film.title} 수정`}
                  onClick={() => setEditing(film)}
                  className="min-w-0 cursor-pointer text-left font-medium text-gray-900 outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-mega focus-visible:after:ring-inset"
                >
                  <span className="block truncate">{film.title}</span>
                </button>
                {film.ended_on && <span className="shrink-0 text-xs text-gray-600">상영 종료</span>}
                <WeeklyTag
                  film={film}
                  className="relative"
                  onClick={() => setSettlingId(film.id)}
                />
              </div>
              <span className="order-last sm:order-none">
                <HallChips hallCount={hallCount} sent={film.halls} />
              </span>
              <span className="w-20 shrink-0 text-right text-gray-900 tabular-nums">
                <span className="text-xs text-gray-500">사운드</span> {film.sound}
              </span>
              <span className="order-last ml-auto flex shrink-0 items-center justify-end gap-2 text-xs text-gray-600 tabular-nums sm:order-none sm:ml-0 sm:w-44">
                <KdmBadge status={getKdmStatus(film, now)} />
                {!film.has_kdm
                  ? 'KDM 없음'
                  : film.kdm_end
                    ? `~ ${formatKdmTime(film.kdm_end)}`
                    : 'KDM 있음'}
              </span>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <FilmDialog
          film={editing}
          hallCount={hallCount}
          distributors={distributors}
          onClose={() => setEditing(null)}
        />
      )}
      {settling && <SettlementDialog film={settling} onClose={() => setSettlingId(null)} />}
    </QueryState>
  );
};

export default FilmSummary;
