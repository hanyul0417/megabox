/**
 * 직원 급여 명세서
 * - 상단 요약(실수령액·총 급여·공제·기본 정보) → 근무 시간 → 급여/공제 항목
 * - 금액은 숫자와 단위가 분리되지 않도록 nowrap + tabular-nums
 */
import type { UserPositionProps } from '../model/user/type';

import { cn } from '@/shared/lib/utils';

const POSITION_LABEL: Record<string, string> = {
  관리자: '관리자',
  리더: '리더',
  크루: '크루',
  미화: '미화',
};

function fmt(n: number | null | undefined, suffix = '원'): string {
  if (n == null || n === 0) return '-';
  return `${n.toLocaleString()} ${suffix}`;
}

function fmtWon(n: number | null | undefined): string {
  return n != null ? `${n.toLocaleString()}원` : '-';
}

function fmtH(n: number | null | undefined): string {
  if (n == null) return '-';
  return `${n.toFixed(2)}시간`;
}

interface RowProps {
  label: string;
  value: string;
  highlight?: boolean;
  danger?: boolean;
  sub?: boolean;
}

function Row({ label, value, highlight, danger, sub }: RowProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 py-3',
        highlight && 'mt-1 border-t border-gray-200 pt-3.5',
      )}
    >
      <span
        className={cn(
          'min-w-0 text-sm',
          sub ? 'text-gray-500' : 'text-gray-600',
          highlight && 'font-semibold text-gray-900',
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          'shrink-0 whitespace-nowrap text-sm font-medium tabular-nums',
          highlight && 'text-base font-bold',
          highlight && !danger && 'text-mega',
          danger && 'text-red-600',
          !highlight && !danger && 'text-gray-900',
        )}
      >
        {value}
      </span>
    </div>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <h3 className="text-lg font-bold text-gray-900">{title}</h3>;
}

export default function UserPosition({ data }: UserPositionProps) {
  const hasHoliday = (data.holiday_hours ?? 0) > 0 || (data.holiday_pay ?? 0) > 0;

  const infoItems = [
    { label: '총 급여', value: fmtWon(data.gross_pay) },
    { label: '공제', value: fmtWon(data.total_deduction) },
    { label: '시급', value: data.wage ? `${data.wage.toLocaleString()}원` : '-' },
    { label: '총 근무일', value: data.total_work_days != null ? `${data.total_work_days}일` : '-' },
    { label: '지급일', value: data.pay_date ?? '-' },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* ── 요약 ── */}
      <section className="grid gap-6 rounded-3xl bg-mega-light p-5 sm:p-8 lg:grid-cols-2 lg:items-center lg:gap-12">
        <div>
          <p className="text-[15px] text-gray-700">
            <strong className="font-bold text-gray-900">{data.name ?? '-'}</strong>{' '}
            {POSITION_LABEL[data.position ?? ''] ?? data.position ?? ''}
          </p>
          <p className="mt-5 text-[15px] font-semibold text-mega">실수령액</p>
          <p className="mt-1 text-[36px] leading-tight font-bold tracking-tight whitespace-nowrap text-gray-900 tabular-nums sm:text-[44px]">
            {data.net_pay != null ? data.net_pay.toLocaleString() : '-'}
            <span className="ml-0.5 text-2xl font-semibold">원</span>
          </p>
        </div>
        <dl className="divide-y divide-navy-200 border-t border-navy-200 lg:border-t-0">
          {infoItems.map((item) => (
            <div key={item.label} className="flex items-baseline justify-between gap-3 py-2.5">
              <dt className="text-sm text-gray-600">{item.label}</dt>
              <dd className="text-[15px] font-semibold whitespace-nowrap text-gray-900 tabular-nums">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ── 근무 시간 요약 ── */}
      <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
        <SectionTitle title="근무 시간" />
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4 lg:flex lg:justify-between">
          {[
            { label: '총 근무', value: fmtH(data.total_work_hours) },
            { label: '일 평균', value: fmtH(data.avg_daily_hours) },
            { label: '주간', value: fmtH(data.day_hours) },
            { label: '야간', value: fmtH(data.night_hours) },
            { label: '주휴', value: fmtH(data.weekly_allowance_hours) },
            { label: '연차', value: fmtH(data.annual_leave_hours) },
            ...(hasHoliday ? [{ label: '공휴일', value: fmtH(data.holiday_hours) }] : []),
          ].map(({ label, value }) => (
            <div key={label} className="min-w-0">
              <dt className="text-sm text-gray-500">{label}</dt>
              <dd className="mt-0.5 text-lg font-bold whitespace-nowrap text-gray-900 tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
        {/* ── 급여 항목 ── */}
        <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
          <SectionTitle title="급여 항목" />
          <div className="mt-1 divide-y divide-gray-100">
            <Row label="주간급여" value={fmt(data.day_wage)} />
            <Row label="야간급여 (1.5배)" value={fmt(data.night_wage)} />
            <Row label="주휴수당" value={fmt(data.weekly_allowance_pay)} />
            <Row label="연차수당" value={fmt(data.annual_leave_pay)} />
            {hasHoliday && <Row label="공휴일수당 (1.5배)" value={fmt(data.holiday_pay)} />}
          </div>
          <Row label="급여총액" value={fmt(data.gross_pay)} highlight />
        </section>

        {/* ── 공제 항목 ── */}
        <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
          <SectionTitle title="공제 항목" />
          <div className="mt-1 divide-y divide-gray-100">
            <Row label="건강보험" value={fmt(data.insurance_health)} sub />
            <Row label="장기요양보험" value={fmt(data.insurance_care)} sub />
            <Row label="고용보험" value={fmt(data.insurance_employment)} sub />
            <Row label="국민연금" value={fmt(data.insurance_pension)} sub />
          </div>
          <Row label="공제계" value={fmt(data.total_deduction)} danger highlight />
        </section>
      </div>
    </div>
  );
}
