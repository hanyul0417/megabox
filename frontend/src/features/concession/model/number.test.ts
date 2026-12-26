import { describe, expect, it } from 'vitest';

import { cleanNumberText, formatNumber, parseNumberText } from './number';

describe('숫자 입력', () => {
  it('쉼표는 빼고, 허용한 소수 자리까지만 받는다', () => {
    expect(cleanNumberText('1,200', 0)).toBe('1200');
    expect(cleanNumberText('0.125', 3)).toBe('0.125');
    expect(cleanNumberText('0.1255', 3)).toBeNull();
    expect(cleanNumberText('1.5', 0)).toBeNull();
    expect(cleanNumberText('-1', 3)).toBeNull();
    expect(cleanNumberText('123456789', 0)).toBeNull();
    expect(cleanNumberText('', 0)).toBe('');
  });

  it('빈칸과 0 을 구분한다', () => {
    expect(parseNumberText('')).toBeNull();
    expect(parseNumberText('.')).toBeNull();
    expect(parseNumberText('0')).toBe(0);
    expect(formatNumber(1234.5)).toBe('1,234.5');
  });
});
