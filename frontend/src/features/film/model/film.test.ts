import { describe, expect, it } from 'vitest';

import { formatDuration, getKdmStatus, parseDuration } from './film';

describe('parseDuration', () => {
  it('시:분:초, 시:분, 분을 읽는다', () => {
    expect(parseDuration('1:52:30')).toBe(6750);
    expect(parseDuration('1:52')).toBe(6720);
    expect(parseDuration('112')).toBe(6720);
    expect(formatDuration(6750)).toBe('1:52:30');
  });

  it('빈칸은 null, 잘못된 값은 undefined', () => {
    expect(parseDuration(' ')).toBeNull();
    for (const value of ['0', '1:75', 'abc', '999']) expect(parseDuration(value)).toBeUndefined();
  });
});

describe('getKdmStatus', () => {
  const now = new Date('2027-01-10T12:00:00');
  const status = (kdm_start: string | null, kdm_end: string | null, has_kdm = true) =>
    getKdmStatus({ has_kdm, kdm_start, kdm_end }, now);

  it('기간에 따라 상태를 나눈다', () => {
    expect(status(null, null, false)).toBe('none');
    expect(status(null, null)).toBe('unset');
    expect(status('2027-01-11T00:00:00', '2027-01-20T23:59:00')).toBe('before');
    expect(status('2027-01-01T00:00:00', '2027-01-20T23:59:00')).toBe('valid');
    expect(status('2027-01-01T00:00:00', '2027-01-13T12:00:00')).toBe('soon');
    expect(status('2027-01-01T00:00:00', '2027-01-10T12:00:00')).toBe('expired');
  });
});
