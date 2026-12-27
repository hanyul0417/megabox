import { Coffee, Loader2, LogIn, LogOut, RefreshCcw } from 'lucide-react';
import { memo } from 'react';

import type { WorkAction, WorkCurrentStatus } from '@/entities/work-status/api/dto';

import { ACTION_ENABLED } from '@/entities/work-status/api/dto';
import { cn } from '@/shared/lib/utils';

// ── 버튼 정의 ──────────────────────────────────────────────────────────────
const BUTTONS: {
  action: WorkAction;
  label: string;
  icon: typeof LogIn;
  activeClass: string;
}[] = [
  {
    action: 'CHECK_IN',
    label: '출근',
    icon: LogIn,
    activeClass: 'bg-green-600 text-white hover:bg-green-700',
  },
  {
    action: 'BREAK_START',
    label: '휴식',
    icon: Coffee,
    activeClass: 'bg-amber-100 text-amber-900 hover:bg-amber-200',
  },
  {
    action: 'BREAK_END',
    label: '복귀',
    icon: RefreshCcw,
    activeClass: 'bg-mega text-white hover:bg-mega-hover',
  },
  {
    action: 'CHECK_OUT',
    label: '퇴근',
    icon: LogOut,
    activeClass: 'bg-navy-900 text-white hover:bg-navy-950',
  },
];

interface ActionRecord {
  check_in: string | null;
  break_start: string | null;
  break_end: string | null;
  check_out: string | null;
}

// 백엔드에서 "HH:MM:SS" 형식으로 반환됨
function formatTime(timeString: string | null | undefined): string | null {
  if (!timeString) return null;
  return timeString.slice(0, 5); // "HH:MM"
}

interface WorkStatusButtonsProps {
  currentStatus: WorkCurrentStatus;
  isDisabled: boolean; // 직원 미선택 시 전체 비활성
  isSubmitting: boolean;
  submittingAction: WorkAction | null;
  record: ActionRecord | null;
  onAction: (action: WorkAction) => void;
}

export const WorkStatusButtons = memo(
  ({
    currentStatus,
    isDisabled,
    isSubmitting,
    submittingAction,
    record,
    onAction,
  }: WorkStatusButtonsProps) => {
    return (
      <div className="grid grid-cols-2 gap-3">
        {BUTTONS.map(({ action, label, icon: Icon, activeClass }) => {
          const isEnabled = !isDisabled && ACTION_ENABLED[currentStatus][action];
          const isLoading = isSubmitting && submittingAction === action;

          // 이미 기록된 시간 표시
          const timeMap: Record<WorkAction, string | null> = {
            CHECK_IN: formatTime(record?.check_in),
            BREAK_START: formatTime(record?.break_start),
            BREAK_END: formatTime(record?.break_end),
            CHECK_OUT: formatTime(record?.check_out),
          };
          const recordedTime = timeMap[action];

          return (
            <button
              key={action}
              type="button"
              disabled={!isEnabled || isSubmitting}
              onClick={() => isEnabled && onAction(action)}
              className={cn(
                'relative flex min-h-[104px] flex-col items-start justify-between rounded-2xl p-4 text-left sm:min-h-[128px] sm:p-5',
                'touch-manipulation select-none transition-[background-color,scale] duration-150',
                'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                isEnabled
                  ? [activeClass, 'cursor-pointer active:scale-[0.97] active:brightness-90']
                  : 'cursor-not-allowed bg-gray-100 text-gray-400',
              )}
            >
              <span className="flex w-full items-center justify-between gap-2">
                {isLoading ? (
                  <Loader2 className="size-6 animate-spin" />
                ) : (
                  <Icon className="size-6" strokeWidth={1.8} />
                )}
                {recordedTime && (
                  <span className="text-[15px] font-semibold tabular-nums">{recordedTime}</span>
                )}
              </span>
              <span className="text-2xl leading-none font-bold sm:text-[28px]">
                {isLoading ? '처리 중' : label}
              </span>
            </button>
          );
        })}
      </div>
    );
  },
);

WorkStatusButtons.displayName = 'WorkStatusButtons';
