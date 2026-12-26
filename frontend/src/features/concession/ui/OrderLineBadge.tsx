import { formatNumber } from '../model/number';

import type { OrderLineDTO, OrderLineStatus } from '../api/dto';

import { cn } from '@/shared/lib/utils';

const STATUS: Record<OrderLineStatus, { label: string; className: string }> = {
  waiting: { label: '입고 대기', className: 'bg-gray-100 text-gray-600' },
  later: { label: '추후 입고', className: 'bg-warning-bg text-warning' },
  missing: { label: '안 들어옴', className: 'bg-danger-bg text-danger' },
  done: { label: '입고 완료', className: 'bg-success-bg text-success' },
};

const OrderLineBadge = ({ line }: { line: OrderLineDTO }) => {
  const { label, className } = STATUS[line.status];
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-gray-500 tabular-nums">
      <span className={cn('rounded-full px-2 py-0.5 font-semibold whitespace-nowrap', className)}>
        {label}
      </span>
      {line.status === 'later' && line.expected_date && <span>{line.expected_date} 예정</span>}
      {line.status !== 'done' && line.received > 0 && (
        <span>
          {formatNumber(line.quantity)}박스 중 {formatNumber(line.received)}박스 들어옴
        </span>
      )}
    </span>
  );
};

export default OrderLineBadge;
