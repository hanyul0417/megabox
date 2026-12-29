export type CommunityCategoryDTO = '공지' | '자유게시판' | '근무교대' | '휴무신청' | '업무매뉴얼';

// 투표
export interface CreatePollDTO {
  options: string[];
  multiple: boolean;
  anonymous: boolean;
  closes_on: string | null;
}

export interface PollDTO {
  multiple: boolean;
  anonymous: boolean;
  closes_on: string | null;
  is_closed: boolean;
  voter_count: number;
  options: {
    id: number;
    text: string;
    count: number;
    voted_by_me: boolean;
    /** 익명 투표면 비어 있다 */
    voters: string[];
  }[];
}

// 공지 확인 현황
export interface NoticeConfirmUserDTO {
  user_id: number;
  name: string;
  position: string;
  confirmed_at: string | null;
}

export interface NoticeConfirmationsDTO {
  confirmed: NoticeConfirmUserDTO[];
  unconfirmed: NoticeConfirmUserDTO[];
}

// 첨부파일 DTO
export interface AttachmentDTO {
  id: number;
  filename: string;
  original_filename: string;
  content_type: string;
  file_size: number;
  url: string;
  is_image: boolean;
  created_at: string;
}

// 멘션 유저 정보
export interface MentionedUserDTO {
  id: number;
  username: string;
  name: string;
}

// 게시글 생성 DTO
export interface CreatePostRequestDTO {
  title: string;
  content: string;
  category: CommunityCategoryDTO;
  poll?: CreatePollDTO;
}

export interface CreatePostResponseDTO {
  id: number;
  title: string;
  content: string;
  category: string;
  created_at: string;
}

// 댓글 DTO
export interface CommentDTO {
  id: number;
  post_id: number;
  author_id: number;
  author_name: string;
  author_position: string;
  author_profile_image?: string | null;
  /** "남" / "여" — 기본 프로필 아이콘용 */
  author_gender?: string | null;
  content: string;
  created_at: string;
  updated_at: string;
  like_count?: number;
  is_liked?: boolean;
  mentions?: MentionedUserDTO[];
  comment_type?: 'normal' | 'approved' | 'rejected';
}

// 게시글 DTO
export interface CommunityPostDTO {
  id: number;
  category: CommunityCategoryDTO;
  title: string;
  content: string;
  author_id: number;
  author_name: string;
  author_position: string;
  author_profile_image?: string | null;
  /** "남" / "여" — 기본 프로필 아이콘용 */
  author_gender?: string | null;
  system_generated: boolean;
  created_at: string;
  updated_at: string;
  comments: CommentDTO[];
  comments_count?: number;
  likes_count?: number;
  liked_by_me?: boolean;
  /** 관리자에 의해 상단 고정된 게시글 여부 */
  is_pinned?: boolean;
  attachments?: AttachmentDTO[];
  /** 목록에서만 내려온다 */
  has_poll?: boolean;
  /** 아래는 상세에서만 내려온다 */
  poll?: PollDTO | null;
  confirmed_by_me?: boolean;
}

// 고정 게시글 DTO (제목만)
export interface PinnedPostDTO {
  id: number;
  category: CommunityPostDTO['category'];
  title: string;
  author_name: string;
  created_at: string;
  pinned_at: string;
}

// 고정 게시글 조회 파라미터
export interface GetPinnedPostsParams {
  category?: string;
  exclude_system?: boolean;
}

// 게시글 목록 DTO
export interface CommunityPostListResponseDTO {
  items: CommunityPostDTO[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  previous: number | null;
  next: number | null;
}

// 댓글 조회 DTO
export interface CommentsResponseDTO {
  items: CommentDTO[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  previous: number | null;
  next: number | null;
}

// 댓글 생성 DTO
export interface CreateCommentRequestDTO {
  content: string;
}

// 게시글 목록 요청 파라미터
export interface GetCommunityPostsParams {
  category?: string;
  exclude_system?: boolean;
  page?: number;
  page_size?: number;
  search?: string;
  order?: 'latest' | 'oldest' | 'popular';
}

// 카테고리별 글 갯수
export interface CategoryCountsResponse {
  counts: Record<string, number>;
}

// 유저 검색 결과 (멘션 자동완성)
export interface UserSearchResultDTO {
  id: number;
  username: string;
  name: string;
  position: string;
}
