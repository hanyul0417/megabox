import type { KdmStatus } from '../model/film';

import { cn } from '@/shared/lib/utils';

const LABELS: Partial<Record<KdmStatus, { text: string; className: string }>> = {
  before: { text: '시작 전', className: 'bg-gray-100 text-gray-600' },
  soon: { text: '만료 임박', className: 'bg-warning-bg text-warning' },
  expired: { text: '만료', className: 'bg-danger-bg text-danger' },
};

/** 확인이 필요한 KDM 상태만 표시한다 */
const KdmBadge = ({ status }: { status: KdmStatus }) => {
  const label = LABELS[status];
  return (
    label && (
      <span
        className={cn(
          'inline-block rounded-md px-1.5 py-1 text-[11px] leading-none font-bold whitespace-nowrap',
          label.className,
        )}
      >
        {label.text}
      </span>
    )
  );
};

export default KdmBadge;
