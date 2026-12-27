export interface StaffDTO {
  id: number;
  name: string;
  position: string;
}

export interface FoundItemDTO {
  id: number;
  /** 물건에 적는 접수번호 (영문+숫자 4자리) */
  code: string;
  /** YYYY-MM-DD */
  found_date: string;
  place: string;
  item: string;
  finder_name: string;
  /** null 이면 보관 중 */
  returned_at: string | null;
  receiver_name: string;
  receiver_phone: string;
  /** 물건을 건넨 직원 */
  handler_name: string;
}

export interface SaveFoundItemRequestDTO {
  found_date: string;
  place: string;
  item: string;
  /** 수정할 때 null 이면 기존 습득자를 그대로 둔다 */
  finder_id: number | null;
}

export interface ReturnFoundItemRequestDTO {
  handler_id: number;
  receiver_name: string;
  receiver_phone: string;
}

export interface SaveLostReportRequestDTO {
  lost_date: string;
  customer_name: string;
  phone: string;
  place: string;
  item: string;
  detail: string;
}

export interface LostReportDTO extends SaveLostReportRequestDTO {
  id: number;
  /** null 이면 찾는 중 */
  resolved_at: string | null;
}
