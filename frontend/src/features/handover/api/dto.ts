export interface HandoverAdminDTO {
  id: number;
  name: string;
  /** 직접 고른 색(#rrggbb). 고르지 않았으면 null */
  color: string | null;
}

export interface HandoverPartDTO {
  /** 기본 파트는 null (삭제할 수 없음) */
  id: number | null;
  name: string;
}

export interface HandoverCommentDTO {
  id: number;
  /** 계정이 삭제되면 null */
  author_id: number | null;
  author_name: string;
  content: string;
  created_at: string;
  edited_at: string | null;
}

export interface HandoverNoteDTO {
  id: number;
  /** YYYY-MM-DD */
  handover_date: string;
  author_id: number | null;
  author_name: string;
  content: string;
  is_important: boolean;
  /** 파트가 생기기 전의 글은 null */
  part: string | null;
  /** 관리자 전체가 확인. false 면 confirm_user_ids 만 */
  confirm_all: boolean;
  confirm_user_ids: number[];
  created_at: string;
  edited_at: string | null;
  read_user_ids: number[];
  comments: HandoverCommentDTO[];
}

export interface HandoverNoteRequestDTO {
  handover_date: string;
  content: string;
  is_important: boolean;
  part: string;
  confirm_all: boolean;
  confirm_user_ids: number[];
}
