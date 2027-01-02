/** 담당자·이메일·연락처가 여러 개면 줄바꿈으로 나뉜다 */
export interface SaveDistributorRequestDTO {
  name: string;
  /** 영화목록에서 이 배급사의 영화가 따르는 정산 방식 */
  settlement: 'monthly' | 'weekly';
  /** 주정산 시작 요일 0=월 ~ 6=일 */
  settlement_day: number;
  bank: string;
  account_number: string;
  manager: string;
  email: string;
  phone: string;
}

export interface DistributorDTO extends SaveDistributorRequestDTO {
  id: number;
}

export interface UploadDistributorsResponseDTO {
  created: number;
  updated: number;
}
