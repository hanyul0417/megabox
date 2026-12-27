/** 담당자·이메일·연락처가 여러 개면 줄바꿈으로 나뉜다 */
export interface SaveDistributorRequestDTO {
  name: string;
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
