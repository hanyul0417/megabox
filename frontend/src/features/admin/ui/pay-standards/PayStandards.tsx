import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import {
  useDefaultWagesQuery,
  useFillPayStandardsMutation,
  useHolidaysQuery,
  useInsuranceRatesQuery,
  usePayDatesQuery,
} from '../../api/queries';
import { MONTHS } from '../../model/payStandard';

import HolidayCard from './HolidayCard';
import InsuranceCard from './InsuranceCard';
import PayDateCard from './PayDateCard';
import WageCard from './WageCard';

import { Button } from '@/shared/components/ui/button';
import QueryState from '@/shared/components/ui/QueryState';
import { Spinner } from '@/shared/components/ui/spinner';

const MIN_YEAR = 2020;

const PayStandards = () => {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);

  const wagesQuery = useDefaultWagesQuery();
  const ratesQuery = useInsuranceRatesQuery();
  const payDatesQuery = usePayDatesQuery(year);
  const holidaysQuery = useHolidaysQuery(year);
  const fillMutation = useFillPayStandardsMutation();

  const queries = [wagesQuery, ratesQuery, payDatesQuery, holidaysQuery];
  const wages = wagesQuery.data ?? [];
  const rateList = ratesQuery.data ?? [];
  const payDates = payDatesQuery.data ?? [];
  const holidays = holidaysQuery.data ?? [];

  const missing = {
    holidays: holidays.length === 0,
    wage: !wages.some((item) => item.year === year),
    months: MONTHS.filter((month) => !payDates.some((item) => item.month === month)),
  };
  const fillable = [
    missing.holidays && '공휴일',
    missing.wage && '최저시급',
    missing.months.length > 0 && '급여 지급일',
  ].filter((label) => label !== false);
  const hasRates = rateList.some((item) => item.year === year);
  const missingLabels = hasRates ? fillable : [...fillable, '4대보험 요율'];

  const handleFill = () =>
    fillMutation.mutate(
      { year, ...missing },
      {
        onSuccess: (failed) => {
          if (failed.length === 0) toast.success(`${year}년 ${fillable.join(', ')}을 채웠습니다.`);
          else toast.warning(`${failed.join(', ')}은 아직 가져올 수 없습니다.`);
        },
      },
    );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="이전 해"
          disabled={year <= MIN_YEAR || fillMutation.isPending}
          onClick={() => setYear(year - 1)}
        >
          <ChevronLeft className="size-5" />
        </Button>
        <h2 className="min-w-20 text-center text-lg font-bold text-gray-900 tabular-nums">
          {year}년
        </h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="다음 해"
          disabled={year > currentYear || fillMutation.isPending}
          onClick={() => setYear(year + 1)}
        >
          <ChevronRight className="size-5" />
        </Button>
      </div>

      <QueryState
        query={{
          isLoading: queries.some((query) => query.isLoading),
          isError: queries.some((query) => query.isError),
          refetch: () => Promise.all(queries.map((query) => query.refetch())),
        }}
      >
        {/* 지난 해는 비어 있어도 다시 채울 일이 없다 */}
        {year >= currentYear && missingLabels.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-mega-soft px-4 py-3">
            <p className="text-sm text-gray-700">
              {year}년에 아직 없는 항목:{' '}
              <span className="font-semibold text-gray-900">{missingLabels.join(', ')}</span>
              {!hasRates && ' (4대보험은 직접 입력)'}
            </p>
            {fillable.length > 0 && (
              <Button size="sm" onClick={handleFill} disabled={fillMutation.isPending}>
                {fillMutation.isPending ? <Spinner className="size-4" /> : <Download />}한 번에
                채우기
              </Button>
            )}
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <WageCard year={year} wages={wages} />
          <InsuranceCard key={`rates-${year}`} year={year} rateList={rateList} />
          <PayDateCard key={`dates-${year}`} year={year} payDates={payDates} />
          <HolidayCard key={`holidays-${year}`} year={year} holidays={holidays} />
        </div>
      </QueryState>
    </div>
  );
};

export default PayStandards;
