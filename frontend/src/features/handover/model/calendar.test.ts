import { describe, expect, it } from 'vitest';

import { getPeriodLabel, getVisibleDays, groupByDate, parseKey, toKey } from './calendar';

import type { HandoverNoteDTO } from '../api/dto';

const day = (key: string) => parseKey(key)!;
const range = (view: 'week' | 'month', key: string) => {
  const days = getVisibleDays(view, day(key)).map(toKey);
  return [days[0], days[days.length - 1], days.length];
};

describe('getVisibleDays', () => {
  it('주간은 월요일부터 일요일까지', () => {
    expect(range('week', '2026-12-21')).toEqual(['2026-12-21', '2026-12-27', 7]);
    expect(range('week', '2026-12-27')).toEqual(['2026-12-21', '2026-12-27', 7]);
    expect(range('week', '2026-12-31')).toEqual(['2026-12-28', '2027-01-03', 7]);
  });

  it('월간은 앞뒤 달을 포함해 주 단위로 채운다', () => {
    expect(range('month', '2026-12-15')).toEqual(['2026-11-30', '2027-01-03', 35]);
    expect(range('month', '2026-08-31')).toEqual(['2026-07-27', '2026-09-06', 42]);
  });
});

it('기간 제목', () => {
  expect(getPeriodLabel('week', day('2026-12-26'))).toBe('2026년 12월 21일 – 27일');
  expect(getPeriodLabel('week', day('2026-12-31'))).toBe('2026년 12월 28일 – 1월 3일');
  expect(getPeriodLabel('month', day('2026-12-31'))).toBe('2026년 12월');
});

it('잘못된 날짜는 null', () => {
  expect(parseKey('2026-02-30')).toBeNull();
  expect(parseKey('내일')).toBeNull();
  expect(parseKey(null)).toBeNull();
});

it('처리할 중요 글을 먼저, 나머지는 최신순으로 묶는다', () => {
  const note = (id: number, is_important = false, completed_at: string | null = null) =>
    ({ id, is_important, completed_at, handover_date: '2026-12-26' }) as HandoverNoteDTO;
  const groups = groupByDate([note(1, true), note(2, true, '2026-12-26T10:00:00'), note(3)]);
  expect(groups.get('2026-12-26')?.map((n) => n.id)).toEqual([1, 3, 2]);
});
