import { STATUS } from '../model/request';

import type { RequestStatus } from '../api/dto';

import { cn } from '@/shared/lib/utils';

const StatusBadge = ({ status }: { status: RequestStatus }) => (
  <span
    className={cn(
      'inline-block shrink-0 rounded-md px-2 py-1 text-xs leading-none font-bold whitespace-nowrap',
      STATUS[status].className,
    )}
  >
    {STATUS[status].label}
  </span>
);

export default StatusBadge;
