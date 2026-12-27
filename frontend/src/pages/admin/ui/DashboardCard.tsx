import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';

import type { PropsWithChildren } from 'react';

interface DashboardCardProps extends PropsWithChildren {
  title: string;
  /** '전체 보기' 로 이동할 화면 */
  to: string;
}

const DashboardCard = ({ title, to, children }: DashboardCardProps) => (
  <section className="min-w-0 overflow-hidden rounded-2xl border border-gray-200 bg-white">
    <header className="flex items-center justify-between border-b border-gray-200 px-4 py-3.5 sm:px-6">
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
    {children}
  </section>
);

export default DashboardCard;
