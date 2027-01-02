export type RequestKind = 'feature' | 'change' | 'bug';
export type Urgency = 'low' | 'normal' | 'urgent';
export type RequestStatus = 'received' | 'reviewing' | 'developing' | 'done' | 'hold' | 'rejected';

export interface BranchFileDTO {
  id: number;
  filename: string;
  size: number;
  is_image: boolean;
}

export interface SaveDevRequestDTO {
  title: string;
  kind: RequestKind;
  /** 관련 화면 */
  screen: string;
  content: string;
  urgency: Urgency;
  /** YYYY-MM-DD */
  desired_date: string | null;
}

export interface DevRequestDTO extends SaveDevRequestDTO {
  id: number;
  /** 의뢰한 지점 (안산, 진천) */
  branch: string;
  author_name: string;
  status: RequestStatus;
  /** 보류·반려 사유 */
  status_reason: string;
  /** 완료 예정일 */
  due_date: string | null;
  created_at: string;
  files: BranchFileDTO[];
  /** 읽지 않은 댓글 수. 목록에서만 내려온다 */
  unread: number;
  can_edit: boolean;
  can_change_status: boolean;
}

export interface ChangeStatusDTO {
  status: RequestStatus;
  reason: string;
  due_date: string | null;
}

export interface BranchMessageDTO {
  id: number;
  /** status: 의뢰 상태를 바꾼 기록 */
  kind: 'text' | 'file' | 'status';
  branch: string;
  sender_name: string;
  /** 남 / 여 (기본 프로필 아이콘) */
  sender_gender: string | null;
  /** 프로필 사진 파일명 */
  sender_photo: string | null;
  content: string;
  file: BranchFileDTO | null;
  is_mine: boolean;
  is_deleted: boolean;
  created_at: string;
}

export interface BranchMessageListDTO {
  messages: BranchMessageDTO[];
  has_more: boolean;
  /** 1:1 상대가 마지막으로 읽은 메시지. 1:1 채팅이 아니면 null */
  other_read_id: number | null;
}

export interface BranchPersonDTO {
  user_id: number;
  branch: string;
  name: string;
  gender: string | null;
  photo: string | null;
}

export interface BranchRoomDTO {
  /** 0: 전체 채팅, 음수: 1:1 채팅 */
  thread_id: number;
  /** 1:1 상대. 전체 채팅이면 null */
  person: BranchPersonDTO | null;
  unread: number;
  last_sender: string | null;
  last_content: string | null;
  last_at: string | null;
}

export interface BranchUnreadDTO {
  /** 확인할 의뢰 수 */
  requests: number;
  /** 읽지 않은 채팅 수 */
  chat: number;
}
