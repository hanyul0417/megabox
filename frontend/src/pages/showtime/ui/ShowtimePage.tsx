import { Clapperboard } from 'lucide-react';

import { ShowtimeBoard } from '@/features/showtime';
import { PageHeader } from '@/shared/components/ui/PageHeader';

export default function ShowtimePage() {
  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <PageHeader
        icon={<Clapperboard className="size-5 text-mega" />}
        iconBg="bg-mega-soft"
        title="상영시간표"
        description="우리 지점 영화 상영 일정과 잔여 좌석"
      />
      <ShowtimeBoard />
    </div>
  );
}
