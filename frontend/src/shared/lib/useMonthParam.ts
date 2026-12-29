import { format } from 'date-fns';
import { useSearchParams } from 'react-router';

const MONTH_PATTERN = /^20\d{2}-(0[1-9]|1[0-2])$/;

/** 보고 있는 월(YYYY-MM)을 주소에 담는다. 없으면 이번 달 */
export const useMonthParam = () => {
  const [params, setParams] = useSearchParams();
  const param = params.get('month') ?? '';
  const month = MONTH_PATTERN.test(param) ? param : format(new Date(), 'yyyy-MM');
  return [month, (next: string) => setParams({ month: next }, { replace: true })] as const;
};
