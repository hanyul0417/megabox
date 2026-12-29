import { describe, expect, it } from 'vitest';

import { describeDetails } from './describe';

const text = (event_type: string, details: Record<string, unknown> | null) =>
  describeDetails({
    id: 1,
    event_type,
    actor_name: null,
    target_name: null,
    details,
    created_at: '',
  });

describe('변경 이력 내용', () => {
  it('바뀐 항목과 시급의 이전 값을 보여준다', () => {
    expect(text('ADMIN_USER_UPDATED', { fields: ['phone', 'wage'], wage: [10030, 11000] })).toBe(
      '연락처, 시급 10,030원 → 11,000원',
    );
  });

  it('항목을 남기기 전의 기록과 사유가 없는 기록은 비워 둔다', () => {
    expect(text('ADMIN_USER_UPDATED', null)).toBe('');
    expect(text('USER_REJECTED', { reason: null })).toBe('');
    expect(text('USER_REJECTED', { reason: '중복 신청' })).toBe('중복 신청');
  });

  it('시급 일괄 변경은 대상과 금액을 보여준다', () => {
    expect(
      text('ADMIN_WAGE_BULK_UPDATED', { wage: 10320, zero_only: true, updated_count: 3 }),
    ).toBe('시급 미설정 직원 3명 → 10,320원');
  });
});
