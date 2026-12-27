export type ContractKind = 'full' | 'addendum';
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
    end_date: string;
    effective_date: string;
    weekly_off: number | null;
    days: (WorkDayDTO & { minutes: number })[];
    weekly_minutes: number;
  };
}

export interface ContractDTO {
  id: number;
  kind: ContractKind;
  user_id: number | null;
  name: string;
  birth_date: string;
  phone: string;
  start_date: string;
  end_date: string;
  document: ContractDocumentDTO;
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
  kind: ContractKind;
  user_id: number | null;
  name: string;
  birth_date: string;
  phone: string;
  start_date: string;
  end_date: string;
  effective_date: string;
  weekly_off: number | null;
  wage: number | null;
  days: WorkDayDTO[];
}

/** 링크와 비밀번호는 만들 때 한 번만 받는다 */
export interface ContractLinkDTO {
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
  seal: string;
  signature: string | null;
}

export interface MyContractDTO {
  id: number;
  kind: ContractKind;
  start_date: string;
  end_date: string;
  signed_at: string;
}

export interface SignPageDTO {
  /** 가운데를 가린 이름 */
  name: string;
  status: ContractStatus;
}

export interface SignRequestDTO {
  password: string;
  address: string;
  /** 투명 PNG (data URL) */
  signature: string;
  agree_contract: true;
  agree_privacy: true;
}

export interface SignDocumentDTO {
  document: ContractDocumentDTO;
  expires_at: string;
  signed_at: string | null;
  /** 서명한 뒤 30분 동안 쓸 수 있는 PDF 주소 */
  pdf_path: string | null;
}
