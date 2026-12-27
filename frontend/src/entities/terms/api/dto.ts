export type TermsKey = 'agree_service' | 'agree_privacy' | 'share_phone' | 'share_birth_date';

export interface TermsItemDTO {
  key: TermsKey;
  title: string;
  required: boolean;
  summary: string;
  body: string;
}

/** 약관 문구는 서버(auth/terms.py)에서 관리한다 */
export interface TermsDTO {
  version: string;
  items: TermsItemDTO[];
}

/** 회원가입과 재동의에 함께 쓰는 동의 내용 */
export type ConsentDTO = { terms_version: string } & Record<TermsKey, boolean>;
