import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface PeriodSelectorProps {
  selectedYear: number;
  selectedMonth: number;
  onChangeYear: (year: number) => void;
  onChangeMonth: (month: number) => void;
}

export default function PeriodSelector({
  selectedYear,
  selectedMonth,
  onChangeYear,
  onChangeMonth,
}: PeriodSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);

  const [tempYear, setTempYear] = useState(selectedYear);
  const [tempMonth, setTempMonth] = useState(selectedMonth);

  const popoverRef = useRef<HTMLDivElement | null>(null);

  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;

  useEffect(() => {
    if (isOpen) {
      setTempYear(selectedYear);
      setTempMonth(selectedMonth);
    }
  }, [isOpen, selectedYear, selectedMonth]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (isOpen && popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      onChangeYear(selectedYear - 1);
      onChangeMonth(12);
    } else {
      onChangeMonth(selectedMonth - 1);
    }
  };

  const handleNextMonth = () => {
    // 이미 현재 연/월이면 막기
    if (selectedYear === currentYear && selectedMonth === currentMonth) {
      return;
    }

    if (selectedMonth === 12) {
      if (selectedYear + 1 > currentYear) return;
      onChangeYear(selectedYear + 1);
      onChangeMonth(1);
    } else {
      if (selectedYear === currentYear && selectedMonth + 1 > currentMonth) {
        return;
      }
      onChangeMonth(selectedMonth + 1);
    }
  };

  const isNextDisabled =
    selectedYear > currentYear || (selectedYear === currentYear && selectedMonth >= currentMonth);

  const isYearNextDisabled = tempYear >= currentYear;

  const formattedDate = `${selectedYear}년 ${selectedMonth}월`;

  const handleConfirm = () => {
    onChangeYear(tempYear);
    onChangeMonth(tempMonth);
    setIsOpen(false);
  };

  return (
    <div className="relative flex h-11 items-center rounded-xl border border-gray-200 bg-white p-1">
      <button
        type="button"
        aria-label="이전 달"
        onClick={handlePrevMonth}
        className="flex size-9 items-center justify-center rounded-lg text-gray-600 transition-colors hover:bg-gray-100"
      >
        <ChevronLeft className="size-5" />
      </button>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="h-9 flex-1 rounded-lg px-3 text-[15px] font-semibold whitespace-nowrap text-gray-900 tabular-nums transition-colors hover:bg-gray-100"
      >
        {formattedDate}
      </button>
      <button
        type="button"
        aria-label="다음 달"
        onClick={handleNextMonth}
        disabled={isNextDisabled}
        className="flex size-9 items-center justify-center rounded-lg text-gray-600 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-300 disabled:hover:bg-transparent"
      >
        <ChevronRight className="size-5" />
      </button>

      {isOpen && (
        <div
          ref={popoverRef}
          className="absolute top-13 right-0 z-50 w-60 animate-in rounded-2xl bg-white p-4 shadow-xl duration-200 fade-in slide-in-from-top-2"
        >
          <div className="flex justify-between items-center mb-3">
            <ChevronLeft
              size={18}
              className="cursor-pointer"
              onClick={() => setTempYear((prev) => prev - 1)}
            />
            <span className="text-sm font-semibold">{tempYear}</span>
            <ChevronRight
              size={18}
              className={`${
                isYearNextDisabled
                  ? 'text-gray-300 cursor-not-allowed'
                  : 'cursor-pointer text-gray-700'
              }`}
              onClick={!isYearNextDisabled ? () => setTempYear((prev) => prev + 1) : undefined}
            />
          </div>

          <div className="grid grid-cols-4 gap-2 mb-4">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => {
              const isFuture =
                tempYear > currentYear || (tempYear === currentYear && month > currentMonth);

              return (
                <button
                  key={month}
                  disabled={isFuture}
                  onClick={() => !isFuture && setTempMonth(month)}
                  className={`py-2 rounded-lg text-xs transition
                    ${
                      isFuture
                        ? 'text-gray-300 cursor-not-allowed'
                        : tempMonth === month
                          ? 'bg-mega text-white'
                          : 'hover:bg-gray-100'
                    }
                  `}
                >
                  {String(month).padStart(2, '0')}
                </button>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleConfirm}
              className="h-9 w-full rounded-lg bg-mega text-sm font-semibold text-white transition-colors hover:bg-mega-hover"
            >
              적용
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
