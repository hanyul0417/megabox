import { expect, it } from 'vitest';

import { formatDay, getDeduction, toRates } from './payStandard';

it('문자열로 온 요율을 숫자로 바꾼다', () => {
  const rates = toRates({
    id: 1,
    year: 2026,
    national_pension_rate: '4.7500' as unknown as number,
    health_insurance_rate: null,
  });
  expect(rates.national_pension_rate).toBe(4.75);
  expect(rates.health_insurance_rate).toBe(0);
});

it('항목마다 10원 미만을 버리고 더한다', () => {
  // 건강 71,900 + 장기요양 9,440(9,447.66) + 고용 18,000 + 연금 95,000
  expect(
    getDeduction(2_000_000, {
      national_pension_rate: 4.75,
      health_insurance_rate: 3.595,
      long_term_care_rate: 13.14,
      employment_insurance_rate: 0.9,
    }),
  ).toBe(194_340);
});

it('날짜에 요일을 붙인다', () => {
  expect(formatDay('2027-02-10')).toBe('2.10 (수)');
});
