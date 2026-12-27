import { describe, expect, it } from 'vitest';

import { formatPhone, maskName } from './format';

describe('formatPhone', () => {
  it('휴대폰 번호에만 하이픈을 넣는다', () => {
    expect(formatPhone('0100000')).toBe('010-0000');
    expect(formatPhone('01000000000')).toBe('010-0000-0000');
    expect(formatPhone('031-000-0000')).toBe('031-000-0000');
  });
});

describe('maskName', () => {
  it('가운데 글자를 가린다', () => {
    expect(['홍', '홍길', '홍길동', '남궁길동'].map(maskName)).toEqual([
      '홍',
      '홍*',
      '홍*동',
      '남**동',
    ]);
  });
});
