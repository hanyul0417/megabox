import type { ConsentDTO, TermsDTO, TermsKey } from '../api/dto';

/** 아무것도 미리 체크하지 않는다 */
export const NOT_AGREED: Record<TermsKey, boolean> = {
  agree_service: false,
  agree_privacy: false,
  share_phone: false,
  share_birth_date: false,
};

export type Agreement = typeof NOT_AGREED;

/** 필수 항목에 모두 동의했을 때만 보낼 내용을 만든다 */
export const toConsent = (terms: TermsDTO | undefined, agreed: Agreement): ConsentDTO | null =>
  terms?.items.every(({ key, required }) => !required || agreed[key])
    ? { terms_version: terms.version, ...agreed }
    : null;
