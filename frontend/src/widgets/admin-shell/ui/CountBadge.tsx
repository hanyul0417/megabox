interface CountBadgeProps {
  count: number;
  /** 스크린리더용 이름 (예: '대기' → "대기 3건") */
  label: string;
}

const CountBadge = ({ count, label }: CountBadgeProps) =>
  count > 0 ? (
    <span
      aria-label={`${label} ${count}건`}
      className="ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-ice px-1.5 text-[11px] font-bold text-mega-active tabular-nums"
    >
      {count > 99 ? '99+' : count}
    </span>
  ) : null;

export default CountBadge;
