import { describe, expect, it } from 'vitest';

import { resolveLegacyAdminPath } from './legacyRoute';

const resolve = (query: string) => resolveLegacyAdminPath(new URLSearchParams(query));

describe('resolveLegacyAdminPath', () => {
  it('예전 탭 주소를 새 경로로 바꾼다', () => {
    expect(resolve('category=staff&tab=attendance')).toBe('/admin/cs/staff/attendance');
    expect(resolve('category=settings&tab=pay-date')).toBe('/admin/cs/pay-standards/pay-dates');
  });

  it('탭이 없거나 알 수 없으면 카테고리 기본 화면으로 보낸다', () => {
    expect(resolve('category=staff')).toBe('/admin/cs/staff/users');
    expect(resolve('category=approval&tab=unknown')).toBe('/admin/cs/approvals/signups');
  });

  it('예전 주소가 아니면 null 을 반환한다', () => {
    expect(resolve('')).toBeNull();
    expect(resolve('category=unknown')).toBeNull();
  });
});
