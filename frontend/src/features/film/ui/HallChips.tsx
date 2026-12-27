import { cn } from '@/shared/lib/utils';

interface HallChipsProps {
  hallCount: number;
  /** 전송된 상영관 번호 */
  sent: number[];
}

/** 상영관 번호를 모두 보여주고 전송된 관을 진하게 표시한다 */
const HallChips = ({ hallCount, sent }: HallChipsProps) => (
  <ul className="flex gap-1">
    {Array.from({ length: hallCount }, (_, i) => i + 1).map((hall) => {
      const isSent = sent.includes(hall);
      return (
        <li
          key={hall}
          aria-label={`${hall}관 ${isSent ? '전송됨' : '전송 안 됨'}`}
          className={cn(
            'flex size-6 items-center justify-center rounded-md text-xs font-semibold tabular-nums',
            isSent ? 'bg-mega text-white' : 'bg-gray-100 text-gray-400',
          )}
        >
          {hall}
        </li>
      );
    })}
  </ul>
);

export default HallChips;
