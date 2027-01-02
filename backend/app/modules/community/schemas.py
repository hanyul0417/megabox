from datetime import date, datetime
from enum import Enum
from typing import Generic, List, Optional, TypeVar

from pydantic import BaseModel, Field, field_validator

from app.modules.auth.models import PositionEnum
from app.modules.community.models import CategoryEnum


class AttachmentResponse(BaseModel):
    """첨부파일 응답"""
    id: int
    filename: str
    original_filename: str
    content_type: str
    file_size: int
    url: str            # /uploads/community/{post_id}/{filename}
    is_image: bool      # content_type이 image/* 이면 True
    created_at: datetime

    class Config:
        from_attributes = True

T = TypeVar("T")


class CategoryCountResponse(BaseModel):
    counts: dict[str, int]


class PostBase(BaseModel):
    title: str = Field(..., max_length=255, description="게시글 제목")
    content: str = Field(..., description="게시글 내용")


class CommentBase(BaseModel):
    content: str = Field(..., description="댓글 내용")


class PollCreate(BaseModel):
    options: List[str] = Field(..., max_length=10, description="투표 항목 (2~10개)")
    multiple: bool = False
    anonymous: bool = False
    closes_on: Optional[date] = None

    @field_validator("options")
    @classmethod
    def clean_options(cls, value: List[str]) -> List[str]:
        options = [v.strip() for v in value if v.strip()]
        if len(options) < 2:
            raise ValueError("투표 항목을 2개 이상 입력해주세요.")
        if len(set(options)) != len(options):
            raise ValueError("같은 투표 항목이 있습니다.")
        if any(len(o) > 100 for o in options):
            raise ValueError("투표 항목은 100자 이하로 입력해주세요.")
        return options


class PollVoteRequest(BaseModel):
    option_ids: List[int] = Field(..., max_length=10, description="선택한 항목 (비우면 취소)")


class PollOptionResponse(BaseModel):
    id: int
    text: str
    count: int
    voted_by_me: bool
    voters: List[str] = Field(default_factory=list, description="투표한 사람 (익명이면 비어 있음)")


class PollResponse(BaseModel):
    multiple: bool
    anonymous: bool
    closes_on: Optional[date] = None
    is_closed: bool
    voter_count: int
    options: List[PollOptionResponse]


class NoticeConfirmUser(BaseModel):
    user_id: int
    name: str
    position: PositionEnum
    confirmed_at: Optional[datetime] = None


class NoticeConfirmationsResponse(BaseModel):
    confirmed: List[NoticeConfirmUser]
    unconfirmed: List[NoticeConfirmUser]


class PostCreate(PostBase):
    """
    게시글 작성
    notice: 관리자
    shift, dayoff: 자동생성(사용자x)
    free_board: 시스템 제외 모두
    manual: 관리자
    """

    category: CategoryEnum = Field(..., description="게시글 카테고리")
    poll: Optional[PollCreate] = Field(None, description="투표 (공지, 자유게시판)")


class CommentCreate(CommentBase):
    """
    댓글 작성: 시스템 제외 모두
    @username 형식으로 유저 태그 가능
    """

    pass


class PostUpdate(BaseModel):
    """
    게시글 수정 (제목, 내용)
    """

    title: Optional[str] = Field(None, max_length=255, description="수정할 제목")
    content: Optional[str] = Field(None, description="수정할 내용")


class PostMove(BaseModel):
    """
    게시판 이동 (관리자)
    """

    category: CategoryEnum = Field(..., description="옮길 게시판")


class CommentUpdate(BaseModel):
    """
    댓글 수정
    """

    content: Optional[str] = Field(None, description="수정할 내용")


class MentionedUserInfo(BaseModel):
    id: int
    username: str
    name: str

    class Config:
        from_attributes = True


class CommentResponse(BaseModel):
    """
    댓글 응답
    """

    id: int
    post_id: int
    author_id: int
    author_name: str
    author_position: PositionEnum
    author_profile_image: Optional[str] = None
    author_gender: Optional[str] = None  # "남" / "여" (기본 프로필 아이콘용)

    content: str
    created_at: datetime
    updated_at: datetime

    like_count: int = Field(0, description="좋아요 개수")
    is_liked: bool = Field(False, description="내가 좋아요를 눌렀는지 여부")
    mentions: List[MentionedUserInfo] = Field(default_factory=list, description="태그된 유저 목록")
    comment_type: Optional[str] = Field("normal", description="normal/approved/rejected")

    class Config:
        from_attributes = True


class PostListResponse(BaseModel):
    """
    게시글 목록조회 응답
    """

    id: int
    category: CategoryEnum

    title: str
    content: str

    author_id: int
    author_name: str
    author_position: PositionEnum
    author_profile_image: Optional[str] = None
    author_gender: Optional[str] = None  # "남" / "여" (기본 프로필 아이콘용)

    created_at: datetime
    updated_at: datetime

    comments_count: int
    likes_count: int = 0
    liked_by_me: bool = False
    is_pinned: bool = False
    attachments: List[AttachmentResponse] = Field(default_factory=list)
    has_poll: bool = False

    class Config:
        from_attributes = True


class PostResponse(BaseModel):
    """
    게시글 상세조회 응답
    """

    id: int
    category: CategoryEnum

    title: str
    content: str

    author_id: int
    author_name: str
    author_position: PositionEnum
    author_profile_image: Optional[str] = None
    author_gender: Optional[str] = None  # "남" / "여" (기본 프로필 아이콘용)

    system_generated: bool
    created_at: datetime
    updated_at: datetime

    comments_count: int
    likes_count: int = 0
    liked_by_me: bool = False
    is_pinned: bool = False
    attachments: List[AttachmentResponse] = Field(default_factory=list)
    poll: Optional[PollResponse] = None
    confirmed_by_me: bool = Field(False, description="공지를 확인했는지 여부")

    class Config:
        from_attributes = True


class PinnedPostResponse(BaseModel):
    """
    고정 게시글 응답 (제목만 노출)
    """

    id: int
    category: CategoryEnum
    title: str
    author_name: str
    created_at: datetime
    pinned_at: datetime


class PaginationParams(BaseModel):
    """
    페이지네이션 유효성
    """

    page: int = Field(1, ge=1, description="요청한 페이지 번호(1부터 시작)")
    page_size: int = Field(5, ge=1, le=50, description="한 페이지에 보여줄 개수")


class PaginatedResponse(BaseModel, Generic[T]):
    """
    페이지네이션 응답
    """

    items: List[T] = Field(default_factory=list)
    total: int = Field(..., ge=0, description="전체 개수")
    page: int = Field(..., ge=1, description="요청한 페이지 번호(1부터 시작)")
    page_size: int = Field(..., ge=1, description="한 페이지에 보여줄 개수")
    total_pages: int = Field(..., ge=1, description="전체 페이지 수")
    previous: int | None = Field(None, description="이전 페이지 번호")
    next: int | None = Field(None, description="다음 페이지 번호")


class SearchScope(str, Enum):
    """
    검색 범위
    """

    all = "all"        # 전체
    title = "title"    # 제목 검색
    content = "content"  # 내용 검색
    author = "author"  # 작성자 검색


class OrderBy(str, Enum):
    """
    정렬 기준
    """

    latest = "latest"   # 최신순
    oldest = "oldest"   # 오래된 순
    popular = "popular"  # 인기순 (댓글 많은 순)


class UserSearchResult(BaseModel):
    """
    멘션 자동완성용 유저 검색 결과
    """

    id: int
    username: str
    name: str
    position: PositionEnum

    class Config:
        from_attributes = True
