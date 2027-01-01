import re
from datetime import date

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.config import now_kst
from app.modules.auth.models import PositionEnum, StatusEnum, User
from app.modules.handover.models import (
    HandoverColor,
    HandoverComment,
    HandoverConfirmer,
    HandoverNote,
    HandoverPart,
    HandoverRead,
)
from app.modules.handover.schemas import (
    HandoverAdminResponse,
    HandoverNoteRequest,
    HandoverNoteResponse,
    HandoverPartResponse,
)
from app.modules.notification.services import create_bulk_notifications

# 월간 달력은 앞뒤 주를 포함해 최대 42일을 조회한다
MAX_RANGE_DAYS = 62
PREVIEW_LENGTH = 80
# 삭제할 수 없는 기본 파트
DEFAULT_PARTS = ("영사", "경리", "매점", "CS", "기타")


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
    fields = HandoverNoteResponse.model_fields.keys() - {"read_user_ids", "confirm_user_ids"}
    return HandoverNoteResponse.model_validate(
        {
            **{name: getattr(note, name) for name in fields},
            "read_user_ids": [read.user_id for read in note.reads],
            "confirm_user_ids": [confirmer.user_id for confirmer in note.confirmers],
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


def _mentioned_ids(content: str, admins: list[User]) -> set[int]:
    """본문에서 @이름으로 태그한 관리자. '@홍길동님'처럼 뒤에 글자가 붙어도 찾는다"""
    # 이름이 겹치면 긴 이름을 먼저 찾는다
    names = sorted({admin.name for admin in admins if admin.name}, key=len, reverse=True)
    if not names:
        return set()
    # 이메일 주소의 @ 는 태그가 아니다
    pattern = rf"(?<![A-Za-z0-9._%+-])@({'|'.join(map(re.escape, names))})"
    found = set(re.findall(pattern, content))
    return {admin.id for admin in admins if admin.name in found}


def _confirmer_ids(note: HandoverNote, admins: list[User]) -> set[int]:
    if note.confirm_all:
        return {admin.id for admin in admins}
    return {confirmer.user_id for confirmer in note.confirmers}


def _notify_note(
    db: Session, user: User, note: HandoverNote, confirmers: set[int], mentioned: set[int]
) -> None:
    """태그된 사람은 태그 알림 하나만 받는다"""
    body = f"{user.name}: {_preview(note.content)}"
    _notify(db, note, mentioned - {user.id}, title="인수인계 태그", body=body)
    _notify(
        db,
        note,
        confirmers - mentioned - {user.id},
        title="중요 인수인계" if note.is_important else "새 인수인계",
        body=body,
    )


# 파트 -----
def list_parts(db: Session) -> list[HandoverPartResponse]:
    return [
        *(HandoverPartResponse(id=None, name=name) for name in DEFAULT_PARTS),
        *map(
            HandoverPartResponse.model_validate,
            db.query(HandoverPart).order_by(HandoverPart.id),
        ),
    ]


def create_part(db: Session, name: str) -> HandoverPart:
    duplicated = HTTPException(409, "이미 있는 파트입니다.")
    if name.casefold() in {part.casefold() for part in DEFAULT_PARTS}:
        raise duplicated
    part = HandoverPart(name=name)
    db.add(part)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise duplicated
    db.refresh(part)
    return part


def delete_part(db: Session, part_id: int) -> None:
    """이 파트로 등록한 글에는 파트 이름이 그대로 남는다"""
    part = db.get(HandoverPart, part_id)
    if not part:
        raise HTTPException(404, "파트를 찾을 수 없습니다.")
    db.delete(part)
    db.commit()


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
        .options(
            selectinload(HandoverNote.comments),
            selectinload(HandoverNote.reads),
            selectinload(HandoverNote.confirmers),
        )
        .filter(HandoverNote.handover_date.between(start, end))
        .order_by(HandoverNote.handover_date, HandoverNote.id)
        .all()
    )
    return [_to_response(note) for note in notes]


# 인수인계 -----
def _apply_assignment(
    db: Session, note: HandoverNote, data: HandoverNoteRequest, admins: list[User]
) -> None:
    """파트와 확인할 사람을 저장한다"""
    # 파트가 삭제된 뒤에도 그 파트로 쓴 글은 수정할 수 있다
    if data.part != note.part and data.part not in {part.name for part in list_parts(db)}:
        raise HTTPException(400, "삭제되었거나 없는 파트입니다.")
    user_ids = set(data.confirm_user_ids)
    if not user_ids <= {admin.id for admin in admins} - {note.author_id}:
        raise HTTPException(400, "확인할 사람으로 지정할 수 없는 계정이 있습니다.")

    note.part = data.part
    note.confirm_all = data.confirm_all
    kept = [confirmer for confirmer in note.confirmers if confirmer.user_id in user_ids]
    added = user_ids - {confirmer.user_id for confirmer in kept}
    note.confirmers = [*kept, *(HandoverConfirmer(user_id=id_) for id_ in sorted(added))]


def create_note(db: Session, user: User, data: HandoverNoteRequest) -> HandoverNoteResponse:
    admins = list_admins(db)
    note = HandoverNote(
        author_id=user.id,
        author_name=user.name,
        handover_date=data.handover_date,
        content=data.content,
        is_important=data.is_important,
        confirm_all=True,
    )
    if data.has_assignment:
        _apply_assignment(db, note, data, admins)
    db.add(note)
    db.flush()  # 알림 링크에 쓸 note.id 확보
    _notify_note(
        db, user, note, _confirmer_ids(note, admins), _mentioned_ids(note.content, admins)
    )
    db.commit()
    return _to_response(note)


def update_note(
    db: Session, user: User, note_id: int, data: HandoverNoteRequest
) -> HandoverNoteResponse:
    note = _get_note(db, note_id)
    _require_author(user, note.author_id)
    admins = list_admins(db)
    old_confirmers = _confirmer_ids(note, admins)
    old_mentioned = _mentioned_ids(note.content, admins)
    if data.content != note.content:
        note.edited_at = now_kst()
    note.handover_date = data.handover_date
    note.content = data.content
    note.is_important = data.is_important
    if data.has_assignment:
        _apply_assignment(db, note, data, admins)
    # 수정하면서 새로 지정하거나 태그한 사람에게만 알린다
    _notify_note(
        db,
        user,
        note,
        _confirmer_ids(note, admins) - old_confirmers,
        _mentioned_ids(note.content, admins) - old_mentioned,
    )
    db.commit()
    return _to_response(note)


def set_date(db: Session, note_id: int, handover_date: date) -> None:
    """작성자가 아닌 관리자도 바꿀 수 있다. 내용은 그대로라 수정됨으로 표시하지 않는다"""
    _get_note(db, note_id).handover_date = handover_date
    db.commit()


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
    note = _get_note(db, note_id)
    if read and user.id not in _confirmer_ids(note, list_admins(db)):
        raise HTTPException(403, "확인 대상으로 지정된 사람만 확인할 수 있습니다.")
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
    admins = list_admins(db)
    mentioned = _mentioned_ids(content, admins) - {user.id}
    recipients = (participants & {admin.id for admin in admins}) - mentioned

    comment = HandoverComment(
        note_id=note_id, author_id=user.id, author_name=user.name, content=content
    )
    db.add(comment)
    body = f"{user.name}: {_preview(content)}"
    _notify(db, note, mentioned, title="인수인계 태그", body=body)
    _notify(db, note, recipients, title="인수인계 댓글", body=body)
    db.commit()
    db.refresh(comment)
    return comment


def update_comment(db: Session, user: User, comment_id: int, content: str) -> HandoverComment:
    comment = _get_comment(db, comment_id)
    _require_author(user, comment.author_id)
    if content != comment.content:
        admins = list_admins(db)
        # 수정하면서 새로 태그한 사람에게만 알린다
        mentioned = _mentioned_ids(content, admins) - _mentioned_ids(comment.content, admins)
        _notify(
            db,
            _get_note(db, comment.note_id),
            mentioned - {user.id},
            title="인수인계 태그",
            body=f"{user.name}: {_preview(content)}",
        )
        comment.content = content
        comment.edited_at = now_kst()
        db.commit()
        db.refresh(comment)
    return comment


def delete_comment(db: Session, comment_id: int) -> None:
    db.delete(_get_comment(db, comment_id))
    db.commit()
