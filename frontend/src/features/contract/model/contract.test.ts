import { describe, expect, it } from 'vitest';

import { checkWorkDay, formatHours } from './contract';

const day = (start: string, end: string, break_start = '', break_end = '') =>
  checkWorkDay({ day: 0, start, end, break_start, break_end });

describe('checkWorkDay', () => {
  it('휴게시간을 뺀 근로시간을 계산한다', () => {
    expect(day('09:00', '15:00', '12:00', '12:30')).toEqual({ minutes: 330 });
    expect(day('09:00', '12:30')).toEqual({ minutes: 210 });
  });

  it('자정을 넘기는 근무를 계산한다', () => {
    expect(day('18:00', '02:30', '23:30', '00:30')).toEqual({ minutes: 450 });
  });

  it('부족하거나 잘못된 휴게시간을 알려준다', () => {
    expect(day('09:00', '13:00').error).toContain('30분');
    expect(day('09:00', '18:00', '12:00', '12:30').error).toContain('60분');
    expect(day('09:00', '15:00', '16:00', '16:30').error).toContain('근무시간 안');
    expect(day('09:00', '15:00', '12:00').error).toContain('모두');
  });
});

it('formatHours', () => {
  expect(formatHours(330)).toBe('5시간 30분');
  expect(formatHours(480)).toBe('8시간');
});
