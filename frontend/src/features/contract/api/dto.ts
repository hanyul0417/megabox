/** full: 근로계약서 전체, addendum: 별첨만, resign: 사직서 */
export type ContractKind = 'full' | 'addendum' | 'resign';
export type ContractStatus = 'waiting' | 'opened' | 'signed' | 'locked' | 'expired' | 'canceled';

export interface WorkDayDTO {
  /** 0=월 ~ 6=일 */
  day: number;
  start: string;
  end: string;
  break_start: string | null;
  break_end: string | null;
}

export interface ContractDocumentDTO {
  title: string;
  intro: string;
  company: { name: string; ceo: string; address: string; phone: string };
  worker: { name: string; birth_date: string; phone: string; address: string };
  wage: number | null;
  articles: {
    no: string;
    title: string;
    items: { no: string; text: string; notes: string[] }[];
  }[];
  schedule: {
    start_date: string;
    /** null 이면 무기한 */
    end_date: string | null;
    effective_date: string;
    weekly_off: number | null;
    days: (WorkDayDTO & { minutes: number })[];
    weekly_minutes: number;
  };
}

export interface ResignationDocumentDTO {
  title: string;
  company: ContractDocumentDTO['company'];
  worker: ContractDocumentDTO['worker'];
  resignation: {
    position: string;
    hire_date: string | null;
    last_work_date: string | null;
    reason: string;
  };
}

export type AnyDocumentDTO = ContractDocumentDTO | ResignationDocumentDTO;

export interface ContractDTO {
  id: number;
  kind: ContractKind;
  user_id: number | null;
  name: string;
  birth_date: string;
  phone: string;
  /** 사직서에는 기간이 없다 */
  start_date: string | null;
  end_date: string | null;
  document: AnyDocumentDTO;
  status: ContractStatus;
  created_by: string;
  created_at: string;
  expires_at: string;
  opened_at: string | null;
  signed_at: string | null;
  signed_ip: string | null;
  signed_agent: string | null;
  pdf_hash: string | null;
}

export interface CreateContractRequestDTO {
  kind: Exclude<ContractKind, 'resign'>;
  user_id: number | null;
  name: string;
  birth_date: string;
  phone: string;
  start_date: string;
  end_date: string | null;
  effective_date: string;
  weekly_off: number | null;
  wage: number | null;
  days: WorkDayDTO[];
}

/** 링크와 비밀번호는 만들 때 한 번만 받는다 */
export interface ContractLinkDTO {
  kind: ContractKind;
  name: string;
  token: string;
  password: string;
  expires_at: string;
}

export interface EmployeeOptionDTO {
  id: number;
  name: string;
  position: string;
  birth_date: string | null;
  phone: string | null;
  /** 개인 시급 (0이면 최저시급) */
  wage: number;
}

export interface ContractOptionsDTO {
  employees: EmployeeOptionDTO[];
  /** 연도 → 최저시급 */
  minimum_wages: Record<string, number>;
}

export interface SealDTO {
  image: string;
  updated_by: string;
  updated_at: string;
}

/** 계약서에 찍힌 도장과 서명 (data URL). 서명 전이면 signature 가 null */
export interface ContractSignaturesDTO {
  /** 사직서에는 회사 도장이 없다 */
  seal: string | null;
  signature: string | null;
}

export interface MyContractDTO {
  id: number;
  kind: ContractKind;
  start_date: string | null;
  end_date: string | null;
  signed_at: string;
}

export interface SignPageDTO {
  kind: ContractKind;
  /** 가운데를 가린 이름 */
  name: string;
  status: ContractStatus;
}

export interface SignRequestDTO {
  password: string;
  /** 근로계약서 */
  address?: string;
  /** 사직서 */
  last_work_date?: string;
  reason?: string;
  /** 투명 PNG (data URL) */
  signature: string;
  agree_contract: true;
  agree_privacy: true;
}

export interface SignDocumentDTO {
  document: AnyDocumentDTO;
  expires_at: string;
  signed_at: string | null;
  /** 서명한 뒤 30분 동안 쓸 수 있는 PDF 주소 */
  pdf_path: string | null;
}
