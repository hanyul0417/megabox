import type { ReactNode } from 'react';

import { cn } from '@/shared/lib/utils';

interface StandardCardProps {
  title: string;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

const StandardCard = ({ title, actions, className, children }: StandardCardProps) => (
  <section aria-label={title} className={cn('rounded-xl border border-gray-200', className)}>
    <div className="flex min-h-13 flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-4 py-2">
      <h3 className="text-base font-bold text-gray-900">{title}</h3>
      <div className="flex gap-2">{actions}</div>
    </div>
    <div className="p-4">{children}</div>
  </section>
);

export default StandardCard;
