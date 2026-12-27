import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';

import type { PropsWithChildren } from 'react';

import { cn } from '@/shared/lib/utils';

interface DashboardCardProps extends PropsWithChildren {
  title: string;
  /** '전체 보기' 로 이동할 화면 */
  to: string;
  /**
   * 긴 목록용. 넓은 화면에서 옆 칸 카드 두 개의 높이를 채우고 넘치는 내용은 카드 안에서 스크롤한다.
   * h-0 + min-h-full: 목록이 길어도 옆 칸 높이를 늘리지 않는다
   */
  fill?: boolean;
}

const DashboardCard = ({ title, to, fill, children }: DashboardCardProps) => (
  <section
    className={cn(
      'min-w-0 overflow-hidden rounded-2xl border border-gray-200 bg-white',
      fill && 'flex max-h-[36rem] flex-col 2xl:row-span-2 2xl:h-0 2xl:max-h-none 2xl:min-h-full',
    )}
  >
    <header className="flex shrink-0 items-center justify-between border-b border-gray-200 px-4 py-3.5 sm:px-6">
      <h2 className="text-base font-bold text-gray-900">{title}</h2>
      <Link
        to={to}
        aria-label={`${title} 전체 보기`}
        className="flex items-center gap-0.5 rounded text-sm font-medium text-gray-500 hover:text-gray-900"
      >
        전체 보기
        <ChevronRight aria-hidden className="size-4" />
      </Link>
    </header>
    {fill ? <div className="min-h-0 overflow-y-auto">{children}</div> : children}
  </section>
);

export default DashboardCard;
