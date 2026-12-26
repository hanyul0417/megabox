from datetime import date

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.config import now_kst
from app.modules.auth.models import PositionEnum, StatusEnum, User
from app.modules.handover.models import (
    HandoverColor,
    HandoverComment,
    HandoverNote,
    HandoverRead,
)
from app.modules.handover.schemas import (
    HandoverAdminResponse,
    HandoverNoteRequest,
    HandoverNoteResponse,
)
from app.modules.notification.services import create_bulk_notifications

# 월간 달력은 앞뒤 주를 포함해 최대 42일을 조회한다
MAX_RANGE_DAYS = 62
PREVIEW_LENGTH = 80


# 공통 -----
def _get_note(db: Session, note_id: int) -> HandoverNote:
    note = db.get(HandoverNote, note_id)
    if not note:
        raise HTTPException(404, "인수인계를 찾을 수 없습니다.")
    return note


def _get_comment(db: Session, comment_id: int) -> HandoverComment:
    comment = db.get(HandoverComment, comment_id)
    if not comment:
        raise HTTPException(404, "댓글을 찾을 수 없습니다.")
    return comment


def _require_author(user: User, author_id: int | None) -> None:
    if author_id != user.id:
        raise HTTPException(403, "작성자만 수정할 수 있습니다.")


def _to_response(note: HandoverNote) -> HandoverNoteResponse:
    fields = HandoverNoteResponse.model_fields.keys() - {"read_user_ids"}
    return HandoverNoteResponse.model_validate(
        {
            **{name: getattr(note, name) for name in fields},
            "read_user_ids": [read.user_id for read in note.reads],
        }
    )


def _preview(text: str) -> str:
    line = " ".join(text.split())
    return line if len(line) <= PREVIEW_LENGTH else line[:PREVIEW_LENGTH] + "…"


def _notify(
    db: Session, note: HandoverNote, recipient_ids: set[int], title: str, body: str
) -> None:
    create_bulk_notifications(
        db,
        recipient_ids=sorted(recipient_ids),
        title=title,
        body=body,
        link=f"/admin/common/handover?day={note.handover_date.isoformat()}&note={note.id}",
    )


# 조회 -----
def list_admins(db: Session) -> list[User]:
    """현재 활동 중인 관리자 (확인 인원, 알림 대상의 기준)"""
    return (
        db.query(User)
        .filter(
            User.position == PositionEnum.admin,
            User.status == StatusEnum.approved,
            User.is_active.is_(True),
            User.deleted_at.is_(None),
        )
        .order_by(User.id)
        .all()
    )


def list_admins_with_color(db: Session) -> list[HandoverAdminResponse]:
    colors = {row.user_id: row.color for row in db.query(HandoverColor)}
    return [
        HandoverAdminResponse(id=admin.id, name=admin.name, color=colors.get(admin.id))
        for admin in list_admins(db)
    ]


def set_color(db: Session, user: User, color: str) -> None:
    db.merge(HandoverColor(user_id=user.id, color=color))
    db.commit()


def list_notes(db: Session, start: date, end: date) -> list[HandoverNoteResponse]:
    if not 0 <= (end - start).days <= MAX_RANGE_DAYS:
        raise HTTPException(400, "조회 기간이 올바르지 않습니다.")
    notes = (
        db.query(HandoverNote)
        .options(selectinload(HandoverNote.comments), selectinload(HandoverNote.reads))
        .filter(HandoverNote.handover_date.between(start, end))
        .order_by(HandoverNote.handover_date, HandoverNote.id)
        .all()
    )
    return [_to_response(note) for note in notes]


# 인수인계 -----
def create_note(db: Session, user: User, data: HandoverNoteRequest) -> HandoverNoteResponse:
    note = HandoverNote(author_id=user.id, author_name=user.name, **data.model_dump())
    db.add(note)
    db.flush()  # 알림 링크에 쓸 note.id 확보
    _notify(
        db,
        note,
        {admin.id for admin in list_admins(db)} - {user.id},
        title="중요 인수인계" if note.is_important else "새 인수인계",
        body=f"{user.name}: {_preview(note.content)}",
    )
    db.commit()
    return _to_response(note)


def update_note(
    db: Session, user: User, note_id: int, data: HandoverNoteRequest
) -> HandoverNoteResponse:
    note = _get_note(db, note_id)
    _require_author(user, note.author_id)
    if data.content != note.content:
        note.edited_at = now_kst()
    note.handover_date = data.handover_date
    note.content = data.content
    note.is_important = data.is_important
    db.commit()
    return _to_response(note)


def delete_note(db: Session, note_id: int) -> None:
    db.delete(_get_note(db, note_id))
    db.commit()


def set_completed(db: Session, user: User, note_id: int, completed: bool) -> None:
    note = _get_note(db, note_id)
    # 이미 완료된 글을 다시 완료해도 처음 처리한 사람을 유지한다
    if completed == (note.completed_at is not None):
        return
    note.completed_at = now_kst() if completed else None
    note.completed_by_name = user.name if completed else None
    db.commit()


def set_read(db: Session, user: User, note_id: int, read: bool) -> None:
    _get_note(db, note_id)
    query = db.query(HandoverRead).filter_by(note_id=note_id, user_id=user.id)
    if not read:
        query.delete()
    elif query.first() is None:
        db.add(HandoverRead(note_id=note_id, user_id=user.id))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()  # 동시에 두 번 눌린 경우 — 이미 확인됨


# 댓글 -----
def create_comment(db: Session, user: User, note_id: int, content: str) -> HandoverComment:
    note = _get_note(db, note_id)
    # 글쓴이 + 이 글에 댓글을 단 사람 (지금도 관리자인 경우만)
    participants = {note.author_id, *(c.author_id for c in note.comments)} - {user.id}
    recipients = participants & {admin.id for admin in list_admins(db)}

    comment = HandoverComment(
        note_id=note_id, author_id=user.id, author_name=user.name, content=content
    )
    db.add(comment)
    _notify(
        db, note, recipients, title="인수인계 댓글", body=f"{user.name}: {_preview(content)}"
    )
    db.commit()
    db.refresh(comment)
    return comment


def update_comment(db: Session, user: User, comment_id: int, content: str) -> HandoverComment:
    comment = _get_comment(db, comment_id)
    _require_author(user, comment.author_id)
    if content != comment.content:
        comment.content = content
        comment.edited_at = now_kst()
        db.commit()
        db.refresh(comment)
    return comment


def delete_comment(db: Session, comment_id: int) -> None:
    db.delete(_get_comment(db, comment_id))
    db.commit()
