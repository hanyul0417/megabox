import { formatKdmTime, getKdmStatus, type KdmStatus } from '../model/film';

import type { FilmDTO } from '../api/dto';

import { cn } from '@/shared/lib/utils';

const LABELS: Partial<Record<KdmStatus, { text: string; className: string }>> = {
  before: { text: '시작 전', className: 'bg-gray-100 text-gray-600' },
  soon: { text: '만료 임박', className: 'bg-warning-bg text-warning' },
  expired: { text: '만료', className: 'bg-danger-bg text-danger' },
};

/** KDM 기간과 상태 */
const KdmCell = ({ film }: { film: FilmDTO }) => {
  const status = getKdmStatus(film, new Date());
  if (status === 'none') return <span className="text-gray-500">없음</span>;
  if (status === 'unset') return <span className="text-gray-900">있음</span>;

  const label = LABELS[status];
  return (
    <div className="space-y-1 text-xs tabular-nums">
      <p className="whitespace-nowrap text-gray-900">
        {film.kdm_start && formatKdmTime(film.kdm_start)} ~
        <br />
        {film.kdm_end && formatKdmTime(film.kdm_end)}
      </p>
      {label && (
        <span
          className={cn(
            'inline-block rounded-md px-1.5 py-1 text-[11px] leading-none font-bold',
            label.className,
          )}
        >
          {label.text}
        </span>
      )}
    </div>
  );
};

export default KdmCell;
