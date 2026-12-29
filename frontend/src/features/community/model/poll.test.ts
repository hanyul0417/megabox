import { describe, expect, it } from 'vitest';

import { EMPTY_POLL, toCreatePoll, toggleOption } from './poll';

describe('toCreatePoll', () => {
  it('빈 항목을 빼고 요청을 만든다', () => {
    expect(toCreatePoll({ ...EMPTY_POLL, options: [' 금 ', '', '토'] })).toEqual({
      options: ['금', '토'],
      multiple: false,
      anonymous: false,
      closes_on: null,
    });
  });

  it('항목이 부족하거나 겹치면 안내한다', () => {
    expect(toCreatePoll({ ...EMPTY_POLL, options: ['금', ' '] })).toContain('2개 이상');
    expect(toCreatePoll({ ...EMPTY_POLL, options: ['금', '금 '] })).toContain('같은');
  });
});

describe('toggleOption', () => {
  it('단일 선택은 바꾸고, 복수 선택은 더하고, 다시 누르면 취소한다', () => {
    expect(toggleOption([1], 2, false)).toEqual([2]);
    expect(toggleOption([1], 2, true)).toEqual([1, 2]);
    expect(toggleOption([1, 2], 1, true)).toEqual([2]);
  });
});
