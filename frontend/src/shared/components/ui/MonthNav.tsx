import { addMonths, format, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/shared/components/ui/button';

interface MonthNavProps {
  /** YYYY-MM */
  month: string;
  onChange: (month: string) => void;
}

const MonthNav = ({ month, onChange }: MonthNavProps) => {
  const date = parseISO(`${month}-01`);
  const move = (amount: number) => onChange(format(addMonths(date, amount), 'yyyy-MM'));

  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon-sm" onClick={() => move(-1)} aria-label="이전 달">
        <ChevronLeft className="size-5" />
      </Button>
      <h2 className="min-w-28 text-center text-lg font-bold text-gray-900 tabular-nums">
        {format(date, 'yyyy년 M월')}
      </h2>
      <Button variant="ghost" size="icon-sm" onClick={() => move(1)} aria-label="다음 달">
        <ChevronRight className="size-5" />
      </Button>
    </div>
  );
};

export default MonthNav;
