import { format, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';

const STORE_NAME = (import.meta.env.VITE_STORE_NAME as string | undefined) ?? '';

interface SheetHeaderProps {
  title: string;
  date: string;
  showCount: number;
}

/** 출력물 머리글 (높이 12mm) */
const SheetHeader = ({ title, date, showCount }: SheetHeaderProps) => (
  <header className="flex h-[12mm] items-start justify-between">
    <div className="flex items-baseline gap-[2.5mm]">
      <strong className="text-[7mm] font-extrabold tracking-tight">
        {format(parseISO(date), 'M.d')}
      </strong>
      <span className="text-[4mm] font-bold">{format(parseISO(date), 'EEEE', { locale: ko })}</span>
    </div>
    <div className="space-y-[1.2mm] text-right">
      <p className="text-[3.8mm] font-bold">{title}</p>
      <p className="text-[2.6mm] text-gray-500">
        {STORE_NAME} · 총 {showCount}회
      </p>
    </div>
  </header>
);

export default SheetHeader;
