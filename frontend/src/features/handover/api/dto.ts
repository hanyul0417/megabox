export interface HandoverAdminDTO {
  id: number;
  name: string;
  /** 직접 고른 색(#rrggbb). 고르지 않았으면 null */
  color: string | null;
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
  completed_at: string | null;
  completed_by_name: string | null;
  created_at: string;
  edited_at: string | null;
  read_user_ids: number[];
  comments: HandoverCommentDTO[];
}

export interface HandoverNoteRequestDTO {
  handover_date: string;
  content: string;
  is_important: boolean;
}
