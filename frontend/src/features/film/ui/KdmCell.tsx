import { formatKdmTime, getKdmStatus } from '../model/film';

import KdmBadge from './KdmBadge';

import type { FilmDTO } from '../api/dto';

/** KDM 기간과 상태 */
const KdmCell = ({ film }: { film: FilmDTO }) => {
  const status = getKdmStatus(film, new Date());
  if (status === 'none') return <span className="text-gray-500">없음</span>;
  if (status === 'unset') return <span className="text-gray-900">있음</span>;

  return (
    <div className="space-y-1 text-xs tabular-nums">
      <p className="whitespace-nowrap text-gray-900">
        {film.kdm_start && formatKdmTime(film.kdm_start)} ~
        <br />
        {film.kdm_end && formatKdmTime(film.kdm_end)}
      </p>
      <KdmBadge status={status} />
    </div>
  );
};

export default KdmCell;
