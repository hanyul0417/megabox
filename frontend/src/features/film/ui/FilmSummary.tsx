import { useFilmsQuery } from '../api/queries';
import { formatKdmTime, getKdmStatus, sortByKdmAlert } from '../model/film';

import HallChips from './HallChips';
import KdmBadge from './KdmBadge';

import QueryState from '@/shared/components/ui/QueryState';

const MAX_ROWS = 7;

/** 대시보드용 — 영화별 전송 현황과 KDM 만료를 한 줄씩 보여준다 */
const FilmSummary = () => {
  const filmsQuery = useFilmsQuery();
  const { films: allFilms = [], hall_count: hallCount = 0 } = filmsQuery.data ?? {};
  const now = new Date();
  const films = sortByKdmAlert(allFilms, now).slice(0, MAX_ROWS);

  return (
    <QueryState query={filmsQuery}>
      {films.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">등록된 영화가 없습니다.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {films.map((film) => (
            <li
              key={film.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm sm:flex-nowrap sm:px-6"
            >
              <span className="w-16 shrink-0 text-gray-500 tabular-nums">
                {film.release_date?.slice(2).replaceAll('-', '.') ?? '미정'}
              </span>
              <span className="min-w-0 grow basis-[calc(100%-11rem)] truncate sm:basis-0 font-medium text-gray-900">
                {film.title}
              </span>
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
      {allFilms.length > MAX_ROWS && (
        <p className="border-t border-gray-100 px-4 py-2.5 text-xs text-gray-500 sm:px-6">
          외 {allFilms.length - MAX_ROWS}편
        </p>
      )}
    </QueryState>
  );
};

export default FilmSummary;
