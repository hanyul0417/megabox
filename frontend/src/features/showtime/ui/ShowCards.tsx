import { Film } from 'lucide-react';
import { useState } from 'react';

import {
  formatClock,
  progressPercent,
  ratingBadge,
  seatTone,
  type ShowStatus,
} from '../model/time';

import type { ShowItemDTO } from '../api/dto';

import { cn } from '@/shared/lib/utils';

export function RatingBadge({ show, className }: { show: ShowItemDTO; className?: string }) {
  const badge = ratingBadge(show.rating_code, show.rating);
  return (
    <span
      title={show.rating}
      className={cn(
        'inline-flex size-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold',
        badge.className,
        className,
      )}
    >
      {badge.label}
    </span>
  );
}

export function Poster({
  url,
  alt,
  className,
}: {
  url: string | null;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return (
      <div className={cn('flex items-center justify-center rounded-lg bg-gray-100', className)}>
        <Film className="size-5 text-gray-300" />
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn('rounded-lg object-cover bg-gray-100', className)}
    />
  );
}

export function Clock({ value, className }: { value: string; className?: string }) {
  const { text, nextDay } = formatClock(value);
  return (
    <span className={className}>
      {text}
      {nextDay && <sup className="ml-0.5 text-[9px] font-medium text-gray-400">+1</sup>}
    </span>
  );
}

/** 상영 회차 하나 (시작·종료·잔여석) */
export function ShowChip({
  show,
  status,
  nowMinutes,
  subtitle,
}: {
  show: ShowItemDTO;
  status: ShowStatus;
  nowMinutes: number | null;
  subtitle?: string;
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border px-3 py-2 transition-colors',
        status === 'ended' && 'border-gray-100 bg-gray-50 opacity-50',
        status === 'playing' && 'border-mega-secondary/40 bg-mega-secondary/5',
        status === 'upcoming' && 'border-gray-200 bg-white',
      )}
    >
      <div className="flex items-baseline gap-1">
        <Clock value={show.start} className="text-base font-bold text-gray-900 tabular-nums" />
        <span className="text-[11px] text-gray-400 tabular-nums">
          ~<Clock value={show.end} />
        </span>
      </div>
      {subtitle && <p className="mt-0.5 truncate text-[11px] text-gray-500">{subtitle}</p>}
      <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px]">
        <span className={cn('tabular-nums', seatTone(show.rest_seats, show.total_seats))}>
          {show.rest_seats === 0 ? '매진' : `${show.rest_seats}/${show.total_seats}석`}
        </span>
        {status === 'playing' && <span className="font-semibold text-mega-secondary">상영중</span>}
        {status === 'ended' && <span className="text-gray-400">종료</span>}
      </div>
      {status === 'playing' && nowMinutes !== null && (
        <div className="absolute inset-x-0 bottom-0 h-0.5 bg-mega-secondary/15">
          <div
            className="h-full bg-mega-secondary"
            style={{ width: `${progressPercent(show, nowMinutes)}%` }}
          />
        </div>
      )}
    </div>
  );
}
