import { getUnsettledWeeks } from '../model/settlement';

import type { FilmDTO } from '../api/dto';

import { cn } from '@/shared/lib/utils';

interface WeeklyTagProps {
  film: FilmDTO;
  onClick: () => void;
  className?: string;
}

/** 주정산 영화에만 작게 표시한다. 누르면 주마다 정산했는지 체크한다 */
const WeeklyTag = ({ film, onClick, className }: WeeklyTagProps) => {
  if (!film.is_weekly) return null;
  const left = getUnsettledWeeks(film).length;
  return (
    <button
      type="button"
      aria-label={`${film.title} 주정산${left > 0 ? ` ${left}주 남음` : ''}`}
      onClick={onClick}
      className={cn(
        'shrink-0 cursor-pointer rounded-sm text-xs font-normal whitespace-nowrap text-gray-600 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      주정산
      {left > 0 && <span className="ml-1 font-semibold text-warning">{left}주 남음</span>}
    </button>
  );
};

export default WeeklyTag;
