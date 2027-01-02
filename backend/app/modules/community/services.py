import re
import secrets
import time
from datetime import date, datetime
from pathlib import Path

from fastapi import HTTPException, UploadFile
from sqlalchemy import and_, exists, func
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.core.pagination import paginate
from app.modules.auth.models import PositionEnum, StatusEnum, User
from app.modules.notification.services import create_bulk_notifications, create_notification
from app.modules.community import confirm_services, poll_services
from app.modules.community.models import (
    CategoryEnum,
    Comment,
    CommentLike,
    CommentMention,
    Post,
    PostAttachment,
    PostLike,
)
from app.modules.community.permissions import (
    can_delete_comment,
    can_delete_post,
    can_move_post,
    can_pin_post,
    can_update_comment,
    can_update_post,
    can_write_comment,
    can_write_post,
)
from app.modules.community.schemas import (
    AttachmentResponse,
    CommentCreate,
    CommentResponse,
    CommentUpdate,
    MentionedUserInfo,
    PaginatedResponse,
    PinnedPostResponse,
    PostCreate,
    PostListResponse,
    PostMove,
    PostResponse,
    PostUpdate,
    UserSearchResult,
)

# 첨부파일 설정
_ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
_ALLOWED_DOC_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",   # xlsx
    "application/vnd.ms-excel",                                             # xls
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",  # docx
    "application/msword",                                                    # doc
}
_ALLOWED_ATTACHMENT_TYPES = _ALLOWED_IMAGE_TYPES | _ALLOWED_DOC_TYPES
_MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024  # 10 MB
_MAX_ATTACHMENTS_PER_POST = 5

# @name 파싱 정규식 (한글 포함)
_MENTION_RE = re.compile(r'@([\w가-힣]+)', re.UNICODE)

# 본문 인라인 이미지 URL 파싱 정규식
_INLINE_IMAGE_RE = re.compile(r'!\[[^\]]*\]\(/uploads/community/inline/([^)]+)\)')

# 본문 서식 태그 ([b] [i] [u] [s] [color=#xxxxxx]) — 검색 시 제거하고 비교 (MySQL 8 REGEXP_REPLACE)
_RICH_TAG_SQL_PATTERN = r"\[/?(b|i|u|s|color)(=#[0-9a-fA-F]{6})?\]"


def _plain_content():
    """서식 태그를 뺀 본문 — '[b]안[/b]녕' 도 '안녕' 으로 검색되도록"""
    return func.regexp_replace(Post.content, _RICH_TAG_SQL_PATTERN, "")

# 카테고리 -> 프론트 라우트 경로
_CATEGORY_PATH = {
    CategoryEnum.notice: "notice",
    CategoryEnum.free_board: "freeboard",
    CategoryEnum.dayoff: "dayoff",
    CategoryEnum.shift: "shift",
    CategoryEnum.manual: "manual",
}


def _build_post_link(post: Post) -> str:
    return f"/community/{_CATEGORY_PATH.get(post.category, 'community')}/{post.id}"


def _truncate(content: str, length: int = 50) -> str:
    content = content.strip()
    return content if len(content) <= length else content[:length] + "..."


def _delete_inline_images(content: str) -> None:
    """본문의 인라인 이미지 물리 파일 삭제"""
    inline_dir = Path(settings.UPLOAD_DIR) / "community" / "inline"
    for filename in _INLINE_IMAGE_RE.findall(content):
        (inline_dir / filename).unlink(missing_ok=True)


def _parse_mentioned_names(content: str) -> list[str]:
    """댓글 내용에서 @name 추출 (한글 이름 포함)"""
    return list(set(_MENTION_RE.findall(content)))


def _resolve_mentions(db: Session, names: list[str]) -> list[User]:
    """name 목록을 User 객체로 변환 (존재하는 유저만)"""
    if not names:
        return []
    return db.query(User).filter(User.name.in_(names)).all()


# 카테고리 -----
def get_category_post_counts(db: Session, category: CategoryEnum | None = None) -> int:
    """
    카테고리 별 게시글 수 조회
    - category=None이면 전체 게시글 수 반환
    """
    query = db.query(func.count(Post.id))
    if category:
        query = query.filter(Post.category == category)
    return query.scalar()


def get_all_category_post_counts(db: Session) -> dict[str, int]:
    """
    모든 카테고리별 게시글 수 반환
    전체 카운트는 공지사항 + 자유게시판만 합산
    """
    counts = {}
    general_total = 0
    for cat in CategoryEnum:
        cat_count = get_category_post_counts(db, cat)
        counts[cat.value] = cat_count
        if cat in (CategoryEnum.notice, CategoryEnum.free_board):
            general_total += cat_count
    counts["전체"] = general_total
    return counts


# 유저 검색 (멘션 자동완성) -----
def search_users(db: Session, q: str, limit: int = 10) -> list[UserSearchResult]:
    """
    @멘션 자동완성용 유저 검색
    - username 또는 name으로 검색
    - system 계정 제외
    """
    from app.modules.auth.models import PositionEnum
    pattern = f"%{q}%"
    users = (
        db.query(User)
        .filter(
            User.is_active == True,
            User.position != PositionEnum.system,
            (User.username.ilike(pattern)) | (User.name.ilike(pattern)),
        )
        .limit(limit)
        .all()
    )
    return [
        UserSearchResult(
            id=u.id,
            username=u.username,
            name=u.name,
            position=u.position,
        )
        for u in users
    ]


# 게시글 -----
def create_post(db: Session, user, data: PostCreate) -> PostResponse:
    """
    게시글 생성
    - 자유게시판: 모두(출근용 제외)
    - 공지: 관리자
    - 교대(대타)/휴무: 자동생성(사용자x)
    """

    # 권한체크
    if not can_write_post(user, data.category):
        raise HTTPException(403, "게시글 작성 권한이 없습니다.")

    # 시스템 생성(근무교대, 휴무신청) 카테고리에 작성 금지
    if data.category in (CategoryEnum.shift, CategoryEnum.dayoff):
        raise HTTPException(400, "이 카테고리는 사용자가 작성할 수 없습니다.")

    post = Post(
        title=data.title,
        content=data.content,
        category=data.category,
        author_id=user.id,
        system_generated=False,
    )

    if data.poll:
        poll_services.add_poll(db, post, data.poll)

    db.add(post)
    db.commit()
    db.refresh(post)

    # 공지사항 등록 시 전체 활성 직원에게 알림 (작성자 제외)
    if data.category == CategoryEnum.notice:
        recipient_ids = [
            u.id for u in db.query(User.id).filter(
                User.id != user.id,
                User.position != PositionEnum.system,
                User.is_active == True,  # noqa: E712
                User.status == StatusEnum.approved,
            ).all()
        ]
        create_bulk_notifications(
            db,
            recipient_ids=recipient_ids,
            title="공지사항",
            body=f"새 공지사항이 등록되었습니다: {data.title}",
            link=f"/community/notice/{post.id}",
        )
        db.commit()

    return _build_post_response(db, post, user)


def get_post(db: Session, post_id: int, user) -> PostResponse:
    """
    게시글 상세 조회 (댓글 제외)
    """
    post = (
        db.query(Post)
        .options(joinedload(Post.author))
        .filter(Post.id == post_id)
        .first()
    )

    if not post:
        raise HTTPException(404, "게시글을 찾을 수 없습니다.")

    return _build_post_response(db, post, user)


def list_posts(
    db: Session,
    user,
    category: CategoryEnum | None = None,
    author_id: int | None = None,
    page: int = 1,
    page_size: int = 5,
    search: str | None = None,
    search_scope: str = "all",
    order_by: str = "latest",
    from_date: date | None = None,
    to_date: date | None = None,
    exclude_system: bool = False,
) -> PaginatedResponse[PostListResponse]:
    """
    게시글 목록 조회
    - 필터링 (내가 쓴 글, 카테고리, 날짜 범위)
    - 검색 (제목, 내용, 작성자 이름) 범위 지정 가능
    - 정렬 옵션(최신순, 오래된 순, 인기순 / 디폴트: 최신순 정렬)
    - 페이지네이션 적용(기본 1페이지, 5개씩 보기)
    """
    query = db.query(Post).options(joinedload(Post.author))

    # 내가 쓴 글 필터
    if author_id:
        query = query.filter(Post.author_id == author_id)

    # 카테고리 필터
    if category:
        query = query.filter(Post.category == category)
    else:
        # 업무 매뉴얼은 매뉴얼 탭에서만 보여준다
        query = query.filter(Post.category != CategoryEnum.manual)
        if exclude_system:
            query = query.filter(
                Post.category.notin_([CategoryEnum.shift, CategoryEnum.dayoff])
            )

    # 검색
    if search:
        search_pattern = f"%{search}%"

        if search_scope == "all":
            query = query.join(Post.author).filter(
                (Post.title.ilike(search_pattern))
                | (_plain_content().ilike(search_pattern))
                | (User.name.ilike(search_pattern))
            )
        elif search_scope == "title":
            query = query.filter(Post.title.ilike(search_pattern))
        elif search_scope == "content":
            query = query.filter(_plain_content().ilike(search_pattern))
        elif search_scope == "author":
            query = query.join(Post.author).filter(User.name.ilike(search_pattern))

    # 날짜 필터
    if from_date:
        query = query.filter(Post.created_at >= from_date)

    if to_date:
        to_datetime = datetime.combine(to_date, datetime.max.time())
        query = query.filter(Post.created_at <= to_datetime)

    # 정렬
    if order_by == "latest":
        query = query.order_by(Post.created_at.desc())
    elif order_by == "oldest":
        query = query.order_by(Post.created_at.asc())
    elif order_by == "popular":
        comment_count = (
            db.query(Comment.post_id, func.count(Comment.id).label("count"))
            .group_by(Comment.post_id)
            .subquery()
        )
        query = query.outerjoin(
            comment_count, Post.id == comment_count.c.post_id
        ).order_by(
            func.coalesce(comment_count.c.count, 0).desc(), Post.created_at.desc()
        )

    return paginate(query, page, page_size, lambda p: _build_post_list_response(db, p, user))


# 게시글 고정 -----
MAX_PINNED_POSTS = 5


def list_pinned_posts(
    db: Session,
    category: CategoryEnum | None = None,
    exclude_system: bool = False,
) -> list[PinnedPostResponse]:
    """
    고정 게시글 목록 (최근 고정 순, 제목만)
    - category 지정 시 해당 카테고리의 고정글만
    - exclude_system 시 휴무신청·근무교대 제외
    """
    query = (
        db.query(Post)
        .options(joinedload(Post.author))
        .filter(Post.pinned_at.isnot(None))
    )
    if category:
        query = query.filter(Post.category == category)
    else:
        query = query.filter(Post.category != CategoryEnum.manual)
        if exclude_system:
            query = query.filter(
                Post.category.notin_([CategoryEnum.shift, CategoryEnum.dayoff])
            )

    posts = query.order_by(Post.pinned_at.desc()).limit(MAX_PINNED_POSTS).all()
    return [
        PinnedPostResponse(
            id=p.id,
            category=p.category,
            title=p.title,
            author_name=p.author.name,
            created_at=p.created_at,
            pinned_at=p.pinned_at,
        )
        for p in posts
    ]


def pin_post(db: Session, user, post_id: int) -> dict:
    """게시글 고정 (관리자 전용, 최대 5개)"""
    if not can_pin_post(user):
        raise HTTPException(403, "게시글 고정은 관리자만 가능합니다.")

    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(404, "게시글이 존재하지 않습니다.")

    if post.pinned_at is None:
        pinned_count = (
            db.query(func.count(Post.id)).filter(Post.pinned_at.isnot(None)).scalar()
        )
        if pinned_count >= MAX_PINNED_POSTS:
            raise HTTPException(
                400, f"고정 게시글은 최대 {MAX_PINNED_POSTS}개까지 가능합니다. 기존 고정을 해제해주세요."
            )
        post.pinned_at = datetime.now()
        db.commit()

    return {"post_id": post.id, "is_pinned": True}


def unpin_post(db: Session, user, post_id: int) -> dict:
    """게시글 고정 해제 (관리자 전용)"""
    if not can_pin_post(user):
        raise HTTPException(403, "게시글 고정 해제는 관리자만 가능합니다.")

    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(404, "게시글이 존재하지 않습니다.")

    if post.pinned_at is not None:
        post.pinned_at = None
        db.commit()

    return {"post_id": post.id, "is_pinned": False}


def update_post(db: Session, user, post_id: int, data: PostUpdate) -> PostResponse:
    """
    게시글 수정
    """
    post = db.query(Post).filter(Post.id == post_id).first()

    if not post:
        raise HTTPException(404, "게시글이 존재하지 않습니다.")

    if not can_update_post(user, post.author_id, post.category):
        raise HTTPException(403, "게시글 수정 권한이 없습니다.")

    if data.title is not None:
        post.title = data.title

    if data.content is not None:
        # 수정 전 본문에 있던 인라인 이미지 중 새 본문에서 사라진 것 삭제
        old_files = set(_INLINE_IMAGE_RE.findall(post.content or ""))
        new_files = set(_INLINE_IMAGE_RE.findall(data.content))
        removed = old_files - new_files
        if removed:
            inline_dir = Path(settings.UPLOAD_DIR) / "community" / "inline"
            for filename in removed:
                (inline_dir / filename).unlink(missing_ok=True)

        post.content = data.content

    db.commit()
    db.expire(post)

    return _build_post_response(db, post, user)


# 직접 글을 쓰는 게시판끼리만 옮길 수 있다 (휴무신청·근무교대는 자동 생성 글)
MOVABLE_CATEGORIES = (
    CategoryEnum.notice,
    CategoryEnum.free_board,
    CategoryEnum.manual,
)


def move_post(db: Session, user, post_id: int, data: PostMove) -> PostResponse:
    """게시판 이동 (관리자 전용). 공지로 옮겨도 새 공지 알림은 보내지 않는다"""
    if not can_move_post(user):
        raise HTTPException(403, "게시판 이동은 관리자만 가능합니다.")

    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(404, "게시글이 존재하지 않습니다.")

    if (
        post.category not in MOVABLE_CATEGORIES
        or data.category not in MOVABLE_CATEGORIES
    ):
        raise HTTPException(400, "휴무신청·근무교대 게시판은 이동할 수 없습니다.")

    if post.poll is not None and data.category not in poll_services.POLL_CATEGORIES:
        raise HTTPException(400, "투표가 있는 글은 공지와 자유게시판으로만 옮길 수 있습니다.")

    if post.category != data.category:
        # 내용을 고친 것이 아니므로 수정 시각은 그대로 둔다 ("수정됨" 표시 방지)
        db.query(Post).filter(Post.id == post_id).update(
            {Post.category: data.category, Post.updated_at: Post.updated_at},
            synchronize_session=False,
        )
        db.commit()
        db.refresh(post)

    return _build_post_response(db, post, user)


def delete_post(db: Session, user, post_id: int):
    """
    게시글 삭제
    - 작성자 또는 관리자만 삭제 가능
    - notice/shift/dayoff는 관리자만 삭제 가능
    - 첨부파일 + 본문 인라인 이미지 물리 파일도 함께 삭제
    """
    post = db.query(Post).filter(Post.id == post_id).first()

    if not post:
        raise HTTPException(404, "게시글이 존재하지 않습니다.")

    if not can_delete_post(user, post.author_id, post.category):
        raise HTTPException(403, "게시글 삭제 권한이 없습니다.")

    # 본문 인라인 이미지 물리 파일 삭제
    _delete_inline_images(post.content)

    # 첨부파일 물리 파일 삭제 (DB cascade 삭제 전에 경로 수집)
    attachments = (
        db.query(PostAttachment).filter(PostAttachment.post_id == post_id).all()
    )
    for att in attachments:
        file_path = _attachment_dir(post_id) / att.filename
        file_path.unlink(missing_ok=True)

    # 게시글 디렉토리 자체도 비어 있으면 삭제
    att_dir = _attachment_dir(post_id)
    try:
        att_dir.rmdir()   # 비어 있을 때만 성공, 파일 남아 있으면 무시
    except OSError:
        pass

    db.delete(post)
    db.commit()

    return {"message": "게시글이 삭제되었습니다."}


# 댓글 -----
def create_comment(
    db: Session, user, post_id: int, data: CommentCreate
) -> CommentResponse:
    """
    댓글 작성
    - 출근용 제외 모두
    - @username 형식으로 유저 태그 가능
    """
    if not can_write_comment(user):
        raise HTTPException(403, "댓글 작성 권한이 없습니다.")

    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(404, "게시글을 찾을 수 없습니다.")

    comment = Comment(post_id=post_id, author_id=user.id, content=data.content)

    db.add(comment)
    db.flush()  # comment.id 확보

    # 멘션 파싱 및 저장
    mentioned_usernames = _parse_mentioned_names(data.content)
    mentioned_users = _resolve_mentions(db, mentioned_usernames)
    for mentioned_user in mentioned_users:
        if mentioned_user.id != user.id:  # 자기 자신 태그 제외
            db.add(CommentMention(
                comment_id=comment.id,
                mentioned_user_id=mentioned_user.id,
            ))

    # 알림: 게시글 작성자에게 새 댓글 알림 (본인 글에 본인이 댓글 단 경우 제외)
    link = _build_post_link(post)
    preview = _truncate(data.content)
    if post.author_id != user.id:
        create_notification(
            db,
            recipient_id=post.author_id,
            title="새 댓글",
            body=f"{user.name}님이 내 게시글에 댓글을 남겼습니다: {preview}",
            link=link,
        )

    # 알림: 댓글에서 태그(멘션)된 유저에게 알림
    # (글쓴이 본인을 태그한 경우는 위의 "새 댓글" 알림과 중복되므로 제외)
    mention_recipient_ids = {
        mu.id for mu in mentioned_users
        if mu.id != user.id and mu.id != post.author_id
    }
    if mention_recipient_ids:
        create_bulk_notifications(
            db,
            recipient_ids=list(mention_recipient_ids),
            title="댓글 태그",
            body=f"{user.name}님이 댓글에서 나를 태그했습니다: {preview}",
            link=link,
        )

    db.commit()
    db.refresh(comment)

    return _build_comment_response(db, comment, user)


def list_comments(db: Session, user, post_id: int, page: int = 1, page_size: int = 10):
    query = (
        db.query(Comment)
        .options(joinedload(Comment.author), joinedload(Comment.mentions).joinedload(CommentMention.mentioned_user))
        .filter(Comment.post_id == post_id)
        .order_by(Comment.created_at.asc())
    )

    return paginate(
        query, page, page_size, lambda c: _build_comment_response(db, c, user)
    )


def update_comment(
    db: Session, user, comment_id: int, data: CommentUpdate
) -> CommentResponse:
    """
    댓글 수정 (멘션 재파싱)
    """
    comment = db.query(Comment).filter(Comment.id == comment_id).first()

    if not comment:
        raise HTTPException(404, "댓글이 존재하지 않습니다.")

    if not can_update_comment(user, comment.author_id):
        raise HTTPException(403, "댓글 수정 권한이 없습니다.")

    if data.content is not None:
        comment.content = data.content

        # 기존 멘션 삭제 후 재파싱
        db.query(CommentMention).filter(CommentMention.comment_id == comment_id).delete()

        mentioned_usernames = _parse_mentioned_names(data.content)
        mentioned_users = _resolve_mentions(db, mentioned_usernames)
        for mentioned_user in mentioned_users:
            if mentioned_user.id != user.id:
                db.add(CommentMention(
                    comment_id=comment_id,
                    mentioned_user_id=mentioned_user.id,
                ))

    db.commit()
    db.expire(comment)

    comment = (
        db.query(Comment)
        .options(joinedload(Comment.author), joinedload(Comment.mentions).joinedload(CommentMention.mentioned_user))
        .filter(Comment.id == comment_id)
        .first()
    )

    return _build_comment_response(db, comment, user)


def delete_comment(db: Session, user, comment_id: int):
    """
    댓글 삭제
    """
    comment = db.query(Comment).filter(Comment.id == comment_id).first()

    if not comment:
        raise HTTPException(404, "댓글이 존재하지 않습니다.")

    if not can_delete_comment(user, comment.author_id):
        raise HTTPException(403, "댓글 삭제 권한이 없습니다.")

    db.delete(comment)
    db.commit()

    return {"message": "댓글이 삭제되었습니다."}


def like_post(db: Session, user, post_id: int):
    """
    게시글 좋아요
    """
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(404, "게시글을 찾을 수 없습니다.")

    existing = (
        db.query(PostLike)
        .filter(PostLike.post_id == post_id, PostLike.user_id == user.id)
        .first()
    )
    if existing:
        raise HTTPException(400, "이미 좋아요를 눌렀습니다.")

    db.add(PostLike(post_id=post_id, user_id=user.id))
    db.commit()

    likes_count = (
        db.query(func.count(PostLike.id))
        .filter(PostLike.post_id == post_id)
        .scalar()
    )
    return {"liked_by_me": True, "likes_count": likes_count}


def unlike_post(db: Session, user, post_id: int):
    """
    게시글 좋아요 취소
    """
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(404, "게시글을 찾을 수 없습니다.")

    existing = (
        db.query(PostLike)
        .filter(PostLike.post_id == post_id, PostLike.user_id == user.id)
        .first()
    )
    if not existing:
        raise HTTPException(400, "좋아요를 누르지 않았습니다.")

    db.delete(existing)
    db.commit()

    likes_count = (
        db.query(func.count(PostLike.id))
        .filter(PostLike.post_id == post_id)
        .scalar()
    )
    return {"liked_by_me": False, "likes_count": likes_count}


def toggle_comment_like(db: Session, user, comment_id: int):
    existing = (
        db.query(CommentLike)
        .filter(CommentLike.comment_id == comment_id, CommentLike.user_id == user.id)
        .first()
    )
    if existing:
        db.delete(existing)
        is_liked = False
    else:
        db.add(CommentLike(comment_id=comment_id, user_id=user.id))
        is_liked = True
    db.commit()
    count = (
        db.query(func.count(CommentLike.id))
        .filter(CommentLike.comment_id == comment_id)
        .scalar()
    )
    return {"is_liked": is_liked, "like_count": count}


# 첨부파일 -----
def _attachment_dir(post_id: int) -> Path:
    return Path(settings.UPLOAD_DIR) / "community" / str(post_id)


def _build_attachment_url(post_id: int, filename: str) -> str:
    return f"/uploads/community/{post_id}/{filename}"


def _build_attachment_response(att: PostAttachment) -> AttachmentResponse:
    return AttachmentResponse(
        id=att.id,
        filename=att.filename,
        original_filename=att.original_filename,
        content_type=att.content_type,
        file_size=att.file_size,
        url=_build_attachment_url(att.post_id, att.filename),
        is_image=att.content_type.startswith("image/"),
        created_at=att.created_at,
    )


async def upload_attachment(
    db: Session,
    user,
    post_id: int,
    file: UploadFile,
) -> AttachmentResponse:
    """게시글 첨부파일 업로드"""
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(404, "게시글을 찾을 수 없습니다.")

    # 업로드 권한: 작성자 또는 관리자
    if post.author_id != user.id and user.position not in (PositionEnum.admin,):
        raise HTTPException(403, "첨부파일 업로드 권한이 없습니다.")

    # 파일 수 제한
    existing_count = (
        db.query(func.count(PostAttachment.id))
        .filter(PostAttachment.post_id == post_id)
        .scalar()
    )
    if existing_count >= _MAX_ATTACHMENTS_PER_POST:
        raise HTTPException(400, f"게시글당 최대 {_MAX_ATTACHMENTS_PER_POST}개까지 첨부 가능합니다.")

    # 파일 타입 검사
    content_type = file.content_type or ""
    if content_type not in _ALLOWED_ATTACHMENT_TYPES:
        raise HTTPException(
            400,
            "허용되지 않는 파일 형식입니다. (jpg/png/webp/gif/pdf/xlsx/docx 허용)",
        )

    # 파일 크기 검사
    contents = await file.read()
    if len(contents) > _MAX_ATTACHMENT_SIZE:
        raise HTTPException(400, "파일 크기는 10MB 이하만 가능합니다.")

    # 저장
    ext = Path(file.filename or "file").suffix.lower() or ""
    filename = f"{post_id}_{user.id}_{int(time.time())}{ext}"
    save_dir = _attachment_dir(post_id)
    save_dir.mkdir(parents=True, exist_ok=True)
    (save_dir / filename).write_bytes(contents)

    att = PostAttachment(
        post_id=post_id,
        uploader_id=user.id,
        filename=filename,
        original_filename=file.filename or filename,
        content_type=content_type,
        file_size=len(contents),
    )
    db.add(att)
    db.commit()
    db.refresh(att)

    return _build_attachment_response(att)


def delete_attachment(db: Session, user, attachment_id: int):
    """첨부파일 삭제 (작성자 또는 관리자)"""
    att = db.query(PostAttachment).filter(PostAttachment.id == attachment_id).first()
    if not att:
        raise HTTPException(404, "첨부파일을 찾을 수 없습니다.")

    if att.uploader_id != user.id and user.position not in (PositionEnum.admin,):
        raise HTTPException(403, "첨부파일 삭제 권한이 없습니다.")

    # 실제 파일 삭제
    file_path = _attachment_dir(att.post_id) / att.filename
    if file_path.exists():
        file_path.unlink(missing_ok=True)

    db.delete(att)
    db.commit()
    return {"message": "첨부파일이 삭제되었습니다."}


async def upload_inline_image(db: Session, user, file: UploadFile) -> dict:
    """본문 인라인 이미지 업로드 (post_id 없이 업로드 가능)"""
    content_type = file.content_type or ""
    if content_type not in _ALLOWED_IMAGE_TYPES:
        raise HTTPException(400, "이미지 파일만 업로드 가능합니다. (jpg/png/webp/gif)")

    contents = await file.read()
    if len(contents) > _MAX_ATTACHMENT_SIZE:
        raise HTTPException(400, "파일 크기는 10MB 이하만 가능합니다.")

    ext = Path(file.filename or "image").suffix.lower() or ".jpg"
    filename = f"{user.id}_{int(time.time())}_{secrets.token_hex(4)}{ext}"
    save_dir = Path(settings.UPLOAD_DIR) / "community" / "inline"
    save_dir.mkdir(parents=True, exist_ok=True)
    (save_dir / filename).write_bytes(contents)

    return {"url": f"/uploads/community/inline/{filename}", "filename": filename}


def _get_attachment_responses(db: Session, post_id: int) -> list[AttachmentResponse]:
    attachments = (
        db.query(PostAttachment)
        .filter(PostAttachment.post_id == post_id)
        .order_by(PostAttachment.created_at.asc())
        .all()
    )
    return [_build_attachment_response(a) for a in attachments]


# sqlalchemy Post -> pydantic PostResponse (응답 스키마 변환) -----
def _post_common_fields(db: Session, post: Post, user=None) -> dict:
    """공통 필드 계산 (댓글 수, 좋아요)"""
    comments_count = (
        db.query(func.count(Comment.id)).filter(Comment.post_id == post.id).scalar()
    )
    likes_count = (
        db.query(func.count(PostLike.id)).filter(PostLike.post_id == post.id).scalar()
    )
    liked_by_me = False
    if user:
        liked_by_me = db.query(
            exists().where(
                and_(PostLike.post_id == post.id, PostLike.user_id == user.id)
            )
        ).scalar()

    return {
        "comments_count": comments_count,
        "likes_count": likes_count,
        "liked_by_me": liked_by_me,
    }


def _build_post_list_response(db: Session, post: Post, user=None) -> PostListResponse:
    common = _post_common_fields(db, post, user)

    return PostListResponse(
        id=post.id,
        category=post.category,
        title=post.title,
        content=post.content,
        author_id=post.author_id,
        author_name=post.author.name,
        author_position=post.author.position,
        author_profile_image=post.author.profile_image,
        author_gender=post.author.gender.value if post.author.gender else None,
        created_at=post.created_at,
        updated_at=post.updated_at,
        attachments=_get_attachment_responses(db, post.id),
        is_pinned=post.pinned_at is not None,
        has_poll=post.poll is not None,
        **common,
    )


def _build_post_response(db: Session, post: Post, user=None) -> PostResponse:
    common = _post_common_fields(db, post, user)

    return PostResponse(
        id=post.id,
        category=post.category,
        title=post.title,
        content=post.content,
        author_id=post.author_id,
        author_name=post.author.name,
        author_position=post.author.position,
        author_profile_image=post.author.profile_image,
        author_gender=post.author.gender.value if post.author.gender else None,
        system_generated=post.system_generated,
        created_at=post.created_at,
        updated_at=post.updated_at,
        attachments=_get_attachment_responses(db, post.id),
        is_pinned=post.pinned_at is not None,
        poll=poll_services.build_poll(db, post, user) if user else None,
        confirmed_by_me=(
            post.category == CategoryEnum.notice
            and user is not None
            and confirm_services.is_confirmed(db, post.id, user.id)
        ),
        **common,
    )


def _build_comment_response(
    db: Session, comment: Comment, user=None
) -> CommentResponse:
    like_count = (
        db.query(func.count(CommentLike.id))
        .filter(CommentLike.comment_id == comment.id)
        .scalar()
    )

    is_liked = False
    if user:
        is_liked = db.query(
            exists().where(
                and_(
                    CommentLike.comment_id == comment.id, CommentLike.user_id == user.id
                )
            )
        ).scalar()

    # 멘션된 유저 목록
    mention_records = (
        db.query(CommentMention)
        .options(joinedload(CommentMention.mentioned_user))
        .filter(CommentMention.comment_id == comment.id)
        .all()
    )
    mentions = [
        MentionedUserInfo(
            id=m.mentioned_user.id,
            username=m.mentioned_user.username,
            name=m.mentioned_user.name,
        )
        for m in mention_records
        if m.mentioned_user
    ]

    return CommentResponse(
        id=comment.id,
        post_id=comment.post_id,
        author_id=comment.author_id,
        author_name=comment.author.name,
        author_position=comment.author.position,
        author_profile_image=comment.author.profile_image,
        author_gender=comment.author.gender.value if comment.author.gender else None,
        content=comment.content,
        created_at=comment.created_at,
        updated_at=comment.updated_at,
        like_count=like_count,
        is_liked=is_liked,
        mentions=mentions,
        comment_type=comment.comment_type or "normal",
    )
