import type { Approval, ApprovalKind } from '../model/approval';
import type { ReactNode } from 'react';

import { cn } from '@/shared/lib/utils';

const KIND_STYLES: Record<ApprovalKind, string> = {
  signup: 'bg-navy-800 text-white',
  dayoff: 'bg-blue-100 text-blue-800',
  shift: 'bg-teal-50 text-teal-800',
  fixed: 'bg-navy-100 text-navy-800',
};

const STATUS = {
  PENDING: { label: '대기', style: 'text-blue-700' },
  APPROVED: { label: '승인', style: 'text-mega' },
  REJECTED: { label: '반려', style: 'text-gray-500' },
};

interface ApprovalRowProps {
  approval: Approval;
  showStatus?: boolean;
  actions?: ReactNode;
}

const ApprovalRow = ({ approval, showStatus, actions }: ApprovalRowProps) => {
  const { kind, label, name, summary, details, note, status, rejectReason, requestedAt } = approval;
  return (
    <li className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
      <span
        className={cn(
          'w-fit shrink-0 rounded-md py-1 text-center text-xs font-bold max-sm:px-2 sm:w-18',
          KIND_STYLES[kind],
        )}
      >
        {label}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-[15px] text-gray-900">
          <strong className="mr-2 font-bold">{name}</strong>
          {summary}
          {showStatus && (
            <span className={cn('ml-2 text-sm font-semibold', STATUS[status].style)}>
              {STATUS[status].label}
            </span>
          )}
        </p>
        {details.length > 0 && (
          <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-gray-600">
            {details.map((detail) => (
              <span key={detail}>{detail}</span>
            ))}
          </p>
        )}
        {note && <p className="break-anywhere text-sm text-gray-600">{note}</p>}
        {rejectReason && (
          <p className="break-anywhere text-sm text-gray-600">반려 사유: {rejectReason}</p>
        )}
        {requestedAt && (
          <p className="text-xs text-gray-500 tabular-nums">
            {requestedAt.slice(0, 10).replaceAll('-', '.')} 신청
          </p>
        )}
      </div>
      {actions && (
        <div
          className="flex shrink-0 gap-2 max-sm:*:flex-1"
          role="group"
          aria-label={`${name} ${label}`}
        >
          {actions}
        </div>
      )}
    </li>
  );
};

export default ApprovalRow;
