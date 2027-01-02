import { format, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';

import type { InsuranceRateResponseDTO } from '../api/dto';

export const RATE_FIELDS = [
  { key: 'national_pension_rate', label: '국민연금' },
  { key: 'health_insurance_rate', label: '건강보험' },
  { key: 'long_term_care_rate', label: '장기요양', note: '건강보험료의 %' },
  { key: 'employment_insurance_rate', label: '고용보험' },
] as const;

export type RateKey = (typeof RATE_FIELDS)[number]['key'];
export type Rates = Record<RateKey, number>;

export const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

/** 서버는 요율을 문자열("4.7500")로 내려준다 */
export const toRates = (dto: InsuranceRateResponseDTO): Rates => ({
  national_pension_rate: Number(dto.national_pension_rate ?? 0),
  health_insurance_rate: Number(dto.health_insurance_rate ?? 0),
  long_term_care_rate: Number(dto.long_term_care_rate ?? 0),
  employment_insurance_rate: Number(dto.employment_insurance_rate ?? 0),
});

/** 급여 계산과 같은 방식: 항목마다 10원 미만은 버린다 */
export const getDeduction = (salary: number, rates: Rates) => {
  // 소수 곱셈 오차로 10원이 덜 나오지 않게 먼저 소수점을 정리한다
  const cut = (base: number, rate: number) =>
    Math.floor(Number(((base * rate) / 1000).toFixed(6))) * 10;
  const health = cut(salary, rates.health_insurance_rate);
  return (
    health +
    cut(health, rates.long_term_care_rate) +
    cut(salary, rates.employment_insurance_rate) +
    cut(salary, rates.national_pension_rate)
  );
};

/** 2027-02-10 → 2.10 (수) */
export const formatDay = (date: string) => format(parseISO(date), 'M.d (EEE)', { locale: ko });
