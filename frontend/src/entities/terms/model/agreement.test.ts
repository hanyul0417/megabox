import { describe, expect, it } from 'vitest';

import { NOT_AGREED, toConsent } from './agreement';

import type { TermsDTO, TermsKey } from '../api/dto';

const item = (key: TermsKey, required: boolean) => ({
  key,
  required,
  title: '',
  summary: '',
  body: '',
});
const terms: TermsDTO = {
  version: 'v1',
  items: [item('agree_service', true), item('agree_privacy', true), item('share_phone', false)],
};

describe('toConsent', () => {
  it('필수 항목에 모두 동의해야 한다', () => {
    expect(toConsent(terms, { ...NOT_AGREED, agree_service: true, share_phone: true })).toBeNull();
    expect(toConsent(undefined, NOT_AGREED)).toBeNull();
  });

  it('선택 항목은 동의하지 않아도 된다', () => {
    const agreed = { ...NOT_AGREED, agree_service: true, agree_privacy: true };
    expect(toConsent(terms, agreed)).toEqual({ terms_version: 'v1', ...agreed });
  });
});
