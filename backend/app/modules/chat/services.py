"""채팅 비즈니스 로직"""
from __future__ import annotations

import json
import logging
from datetime import datetime
from typing import Iterable, Optional

from fastapi import HTTPException
from sqlalchemy import and_, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.config import KST, now_kst, settings
from app.modules.auth.models import PositionEnum, StatusEnum, User
from app.modules.chat import realtime
from app.modules.chat.models import ChatMessage, ChatMessageEdit, ChatRoom, ChatRoomMember
from app.modules.chat.schemas import (
    ChatLastMessage,
    ChatMember,
    ChatMessageOut,
    ChatRoomDetail,
    ChatRoomSummary,
    ChatUser,
)
from app.modules.notification.models import PushSubscription
from app.modules.notification.services import _push_executor, _send_push

logger = logging.getLogger(__name__)

GLOBAL_ROOM_NAME = "전체 채팅방"
GLOBAL_KEY = "global"
MEMBER_PREVIEW_COUNT = 4


# ─────────────────────────────────────────────
# 공통 유틸
# ─────────────────────────────────────────────
def eligible_user_clause():
    """채팅 참여 가능 유저: 재직 + 승인 + 미삭제 + 시스템(키오스크) 계정 제외"""
    return and_(
        User.is_active.is_(True),
        User.status == StatusEnum.approved,
        User.deleted_at.is_(None),
        User.position != PositionEnum.system,
    )


def _naive_kst(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is not None:
        return dt.astimezone(KST).replace(tzinfo=None)
    return dt


def _enum_val(v) -> Optional[str]:
    if v is None:
        return None
    return v.value if hasattr(v, "value") else str(v)


def to_chat_user(user: User) -> ChatUser:
    return ChatUser(
        id=user.id,
        name=user.name,
        position=_enum_val(user.position) or "",
        gender=_enum_val(user.gender),
        profile_image=user.profile_image,
    )


def to_message_out(msg: ChatMessage, client_id: Optional[str] = None) -> ChatMessageOut:
    deleted = msg.deleted_at is not None
    return ChatMessageOut(
        id=msg.id,
        room_id=msg.room_id,
        sender=to_chat_user(msg.sender) if msg.sender else None,
        message_type=msg.message_type,
        content="" if deleted else msg.content,
        is_deleted=deleted,
        created_at=_naive_kst(msg.created_at),
        client_id=client_id,
        attachment_url=None if deleted else msg.attachment_url,
        attachment_width=msg.attachment_width,
        attachment_height=msg.attachment_height,
        is_edited=msg.edited_at is not None and not deleted,
        edited_at=_naive_kst(msg.edited_at),
    )


def is_super_admin(user: User) -> bool:
    """슈퍼관리자 = 환경변수 ADMIN_USERNAME 계정 (기본 'admin')"""
    return user.username == settings.ADMIN_USERNAME


def _preview_text(msg: ChatMessage) -> str:
    if msg.deleted_at is not None:
        return "삭제된 메시지입니다."
    if msg.message_type == "image":
        return "사진"
    text = msg.content.replace("\n", " ").strip()
    return text[:80]


# ─────────────────────────────────────────────
# 전체 채팅방
# ─────────────────────────────────────────────
def ensure_global_room(db: Session) -> ChatRoom:
    stmt = select(ChatRoom).where(ChatRoom.singleton_key == GLOBAL_KEY)
    room = db.execute(stmt).scalars().first()
    if room is not None:
        return room
    try:
        room = ChatRoom(name=GLOBAL_ROOM_NAME, is_global=True, singleton_key=GLOBAL_KEY)
        db.add(room)
        db.commit()
        return room
    except IntegrityError:
        # 다른 워커가 먼저 생성함
        db.rollback()
        return db.execute(stmt).scalars().one()


def sync_global_members(db: Session) -> None:
    """전체 채팅방 멤버를 참여 가능 유저 전원으로 맞춘다 (startup 시 실행)"""
    room = ensure_global_room(db)
    eligible_ids = set(db.execute(select(User.id).where(eligible_user_clause())).scalars())
    current = {
        m.user_id: m
        for m in db.execute(
            select(ChatRoomMember).where(ChatRoomMember.room_id == room.id)
        ).scalars()
    }
    new_ids = eligible_ids - current.keys()
    after_id = _last_message_id(db, room.id) if new_ids else 0
    for uid in new_ids:
        # 전체 채팅방은 기본으로 상단 고정 (사용자가 해제 가능)
        # 새로 들어온 직원은 입장 시점 이후 대화만 보이도록 한다
        db.add(
            ChatRoomMember(
                room_id=room.id, user_id=uid, pinned_at=now_kst(), joined_after_message_id=after_id
            )
        )
    for uid in current.keys() - eligible_ids:
        db.delete(current[uid])
    db.commit()


def ensure_global_membership(db: Session, user: User) -> None:
    """새로 승인된 유저도 별도 처리 없이 전체 채팅방에 들어가도록 조회 시 보정"""
    room = ensure_global_room(db)
    exists = db.execute(
        select(ChatRoomMember.id).where(
            ChatRoomMember.room_id == room.id, ChatRoomMember.user_id == user.id
        )
    ).first()
    if not exists:
        try:
            # 새로 들어온 직원은 입장 시점 이후 대화만 보이도록 한다
            db.add(
                ChatRoomMember(
                    room_id=room.id,
                    user_id=user.id,
                    pinned_at=now_kst(),
                    joined_after_message_id=_last_message_id(db, room.id),
                )
            )
            db.commit()
        except IntegrityError:
            db.rollback()  # 동시 요청으로 이미 추가됨


# ─────────────────────────────────────────────
# 조회
# ─────────────────────────────────────────────
def get_membership(db: Session, room_id: int, user_id: int) -> ChatRoomMember:
    member = db.execute(
        select(ChatRoomMember)
        .options(joinedload(ChatRoomMember.room))
        .where(ChatRoomMember.room_id == room_id, ChatRoomMember.user_id == user_id)
    ).scalar_one_or_none()
    if member is None:
        raise HTTPException(404, "채팅방을 찾을 수 없거나 참여하지 않은 방입니다.")
    return member


def _active_members(db: Session, room_id: int) -> list[ChatRoomMember]:
    return list(
        db.execute(
            select(ChatRoomMember)
            .join(User, User.id == ChatRoomMember.user_id)
            .options(joinedload(ChatRoomMember.user))
            .where(ChatRoomMember.room_id == room_id, eligible_user_clause())
            .order_by(ChatRoomMember.joined_at, ChatRoomMember.id)
        ).scalars()
    )


def member_ids(db: Session, room_id: int) -> list[int]:
    return list(
        db.execute(
            select(ChatRoomMember.user_id)
            .join(User, User.id == ChatRoomMember.user_id)
            .where(ChatRoomMember.room_id == room_id, eligible_user_clause())
        ).scalars()
    )


def _display_name(room: ChatRoom, members: list[ChatRoomMember], me_id: int) -> str:
    if room.name:
        return room.name
    others = [m.user.name for m in members if m.user_id != me_id]
    if not others:
        return "나만의 채팅방"
    if len(others) <= 3:
        return ", ".join(others)
    return f"{', '.join(others[:3])} 외 {len(others) - 3}명"


def _unread_count(db: Session, member: ChatRoomMember, me_id: int) -> int:
    floor = max(member.last_read_message_id, member.joined_after_message_id)
    return db.execute(
        select(func.count(ChatMessage.id)).where(
            ChatMessage.room_id == member.room_id,
            ChatMessage.id > floor,
            ChatMessage.message_type.in_(("text", "image")),
            ChatMessage.deleted_at.is_(None),
            or_(ChatMessage.sender_id.is_(None), ChatMessage.sender_id != me_id),
        )
    ).scalar_one()


def _last_message(db: Session, member: ChatRoomMember) -> Optional[ChatMessage]:
    return db.execute(
        select(ChatMessage)
        .options(joinedload(ChatMessage.sender))
        .where(
            ChatMessage.room_id == member.room_id,
            ChatMessage.id > member.joined_after_message_id,
        )
        .order_by(ChatMessage.id.desc())
        .limit(1)
    ).scalar_one_or_none()


def build_summary(db: Session, member: ChatRoomMember, me: User) -> ChatRoomSummary:
    room = member.room
    members = _active_members(db, room.id)
    last = _last_message(db, member)
    others = [m for m in members if m.user_id != me.id]
    preview_src = others if others else members
    return ChatRoomSummary(
        id=room.id,
        name=_display_name(room, members, me.id),
        custom_name=room.name,
        is_global=room.is_global,
        is_owner=room.created_by == me.id,
        member_count=len(members),
        unread_count=_unread_count(db, member, me.id),
        notify_enabled=member.notify_enabled,
        is_pinned=member.pinned_at is not None,
        last_message=(
            ChatLastMessage(
                id=last.id,
                message_type=last.message_type,
                content=_preview_text(last),
                sender_name=last.sender.name if last.sender else None,
                is_deleted=last.deleted_at is not None,
                created_at=_naive_kst(last.created_at),
            )
            if last
            else None
        ),
        last_message_at=_naive_kst(last.created_at if last else room.created_at),
        member_preview=[to_chat_user(m.user) for m in preview_src[:MEMBER_PREVIEW_COUNT]],
    )


def list_rooms(db: Session, me: User) -> list[ChatRoomSummary]:
    ensure_global_membership(db, me)
    memberships = list(
        db.execute(
            select(ChatRoomMember)
            .options(joinedload(ChatRoomMember.room))
            .where(ChatRoomMember.user_id == me.id)
        ).scalars()
    )
    summaries = [build_summary(db, m, me) for m in memberships]
    # 고정한 방 → 그 외, 각 그룹 안에서는 최근 대화 순
    summaries.sort(
        key=lambda s: (not s.is_pinned, -(s.last_message_at.timestamp() if s.last_message_at else 0))
    )
    return summaries


def room_detail(db: Session, room_id: int, me: User) -> ChatRoomDetail:
    member = get_membership(db, room_id, me.id)
    summary = build_summary(db, member, me)
    members = _active_members(db, room_id)
    return ChatRoomDetail(
        **summary.model_dump(),
        members=[
            ChatMember(
                **to_chat_user(m.user).model_dump(),
                last_read_message_id=m.last_read_message_id,
                is_owner=member.room.created_by == m.user_id,
            )
            for m in members
        ],
        viewer_is_super_admin=is_super_admin(me),
    )


def total_unread(db: Session, me: User) -> int:
    memberships = db.execute(
        select(ChatRoomMember).where(ChatRoomMember.user_id == me.id)
    ).scalars()
    return sum(_unread_count(db, m, me.id) for m in memberships)


def list_messages(
    db: Session, room_id: int, me: User, before_id: Optional[int], limit: int
) -> tuple[list[ChatMessageOut], bool]:
    member = get_membership(db, room_id, me.id)
    stmt = (
        select(ChatMessage)
        .options(joinedload(ChatMessage.sender))
        .where(
            ChatMessage.room_id == room_id,
            ChatMessage.id > member.joined_after_message_id,
        )
    )
    if before_id:
        stmt = stmt.where(ChatMessage.id < before_id)
    rows = list(db.execute(stmt.order_by(ChatMessage.id.desc()).limit(limit + 1)).scalars())
    has_more = len(rows) > limit
    rows = rows[:limit]
    rows.reverse()
    return [to_message_out(r) for r in rows], has_more


def search_users(db: Session, me: User, q: Optional[str]) -> list[ChatUser]:
    stmt = select(User).where(eligible_user_clause(), User.id != me.id)
    if q:
        stmt = stmt.where(User.name.contains(q.strip()))
    users = db.execute(stmt.order_by(User.name).limit(200)).scalars()
    return [to_chat_user(u) for u in users]


# ─────────────────────────────────────────────
# 변경
# ─────────────────────────────────────────────
def _validate_invitees(db: Session, user_ids: Iterable[int], exclude: set[int]) -> list[User]:
    ids = {int(u) for u in user_ids} - exclude
    if not ids:
        return []
    users = list(
        db.execute(select(User).where(User.id.in_(ids), eligible_user_clause())).scalars()
    )
    if len(users) != len(ids):
        raise HTTPException(400, "초대할 수 없는 사용자가 포함되어 있습니다.")
    return users


def _last_message_id(db: Session, room_id: int) -> int:
    return db.execute(
        select(func.coalesce(func.max(ChatMessage.id), 0)).where(ChatMessage.room_id == room_id)
    ).scalar_one()


def _add_system_message(db: Session, room: ChatRoom, content: str) -> ChatMessage:
    msg = ChatMessage(room_id=room.id, sender_id=None, message_type="system", content=content)
    db.add(msg)
    db.flush()
    room.last_message_at = msg.created_at
    return msg


def _join_names(users: list[User]) -> str:
    return ", ".join(f"{u.name}님" for u in users)


def create_room(db: Session, me: User, name: Optional[str], invitee_ids: list[int]) -> int:
    invitees = _validate_invitees(db, invitee_ids, exclude={me.id})
    if not invitees:
        raise HTTPException(400, "초대할 사람을 한 명 이상 선택해주세요.")

    room = ChatRoom(name=(name or "").strip() or None, is_global=False, created_by=me.id)
    db.add(room)
    db.flush()
    db.add(ChatRoomMember(room_id=room.id, user_id=me.id, joined_after_message_id=0))
    for u in invitees:
        db.add(ChatRoomMember(room_id=room.id, user_id=u.id, joined_after_message_id=0))
    sys_msg = _add_system_message(db, room, f"{me.name}님이 {_join_names(invitees)}을 초대했습니다.")
    db.commit()

    targets = [me.id] + [u.id for u in invitees]
    realtime.publish("room:updated", targets, room_id=room.id)
    realtime.publish("message:new", targets, room_id=room.id, message=_dump(to_message_out(sys_msg)))
    return room.id


def update_room(db: Session, room_id: int, me: User, name: Optional[str]) -> None:
    member = get_membership(db, room_id, me.id)
    room = member.room
    is_admin = me.position == PositionEnum.admin
    if room.is_global and not is_admin:
        raise HTTPException(403, "전체 채팅방 이름은 관리자만 변경할 수 있습니다.")
    if not room.is_global and room.created_by != me.id and not is_admin:
        raise HTTPException(403, "방장만 채팅방 이름을 변경할 수 있습니다.")
    new_name = (name or "").strip() or None
    if room.is_global and not new_name:
        new_name = GLOBAL_ROOM_NAME
    if new_name == room.name:
        return
    room.name = new_name
    label = new_name or "기본 이름"
    sys_msg = _add_system_message(db, room, f"{me.name}님이 채팅방 이름을 '{label}'(으)로 변경했습니다.")
    db.commit()
    targets = member_ids(db, room.id)
    realtime.publish("room:updated", targets, room_id=room.id)
    realtime.publish("message:new", targets, room_id=room.id, message=_dump(to_message_out(sys_msg)))


def invite(db: Session, room_id: int, me: User, user_ids: list[int]) -> None:
    member = get_membership(db, room_id, me.id)
    room = member.room
    if room.is_global:
        raise HTTPException(400, "전체 채팅방에는 모든 직원이 자동으로 참여합니다.")
    existing = set(
        db.execute(
            select(ChatRoomMember.user_id).where(ChatRoomMember.room_id == room.id)
        ).scalars()
    )
    invitees = _validate_invitees(db, user_ids, exclude=existing)
    if not invitees:
        raise HTTPException(400, "이미 참여 중인 사용자입니다.")
    after_id = _last_message_id(db, room.id)
    for u in invitees:
        db.add(ChatRoomMember(room_id=room.id, user_id=u.id, joined_after_message_id=after_id))
    sys_msg = _add_system_message(db, room, f"{me.name}님이 {_join_names(invitees)}을 초대했습니다.")
    db.commit()
    targets = member_ids(db, room.id)
    realtime.publish("room:updated", targets, room_id=room.id)
    realtime.publish("message:new", targets, room_id=room.id, message=_dump(to_message_out(sys_msg)))


def leave(db: Session, room_id: int, me: User) -> None:
    member = get_membership(db, room_id, me.id)
    room = member.room
    if room.is_global:
        raise HTTPException(400, "전체 채팅방은 나갈 수 없습니다. 알림을 끄려면 알림 설정을 이용해주세요.")
    db.delete(member)
    db.flush()
    remaining = member_ids(db, room.id)
    if not remaining:
        db.delete(room)
        db.commit()
        realtime.publish("room:removed", [me.id], room_id=room_id)
        return
    if room.created_by == me.id:
        room.created_by = remaining[0]  # 방장 위임 (가장 먼저 참여한 멤버)
    sys_msg = _add_system_message(db, room, f"{me.name}님이 나갔습니다.")
    db.commit()
    realtime.publish("room:removed", [me.id], room_id=room_id)
    realtime.publish("room:updated", remaining, room_id=room_id)
    realtime.publish("message:new", remaining, room_id=room_id, message=_dump(to_message_out(sys_msg)))


def set_pinned(db: Session, room_id: int, me: User, pinned: bool) -> None:
    member = get_membership(db, room_id, me.id)
    if pinned and member.pinned_at is None:
        member.pinned_at = now_kst()
    elif not pinned:
        member.pinned_at = None
    db.commit()
    realtime.publish("room:updated", [me.id], room_id=room_id)


def set_notification(db: Session, room_id: int, me: User, enabled: bool) -> None:
    member = get_membership(db, room_id, me.id)
    member.notify_enabled = enabled
    db.commit()
    realtime.publish("room:updated", [me.id], room_id=room_id)


def mark_read(db: Session, room_id: int, me: User, last_message_id: int) -> int:
    member = get_membership(db, room_id, me.id)
    latest = _last_message_id(db, room_id)
    target = min(last_message_id, latest)
    if target > member.last_read_message_id:
        member.last_read_message_id = target
        db.commit()
        realtime.publish(
            "room:read",
            member_ids(db, room_id),
            room_id=room_id,
            user_id=me.id,
            last_read_message_id=target,
        )
    return member.last_read_message_id


def send_message(
    db: Session, room_id: int, me: User, content: str, client_id: Optional[str]
) -> ChatMessageOut:
    member = get_membership(db, room_id, me.id)
    room = member.room
    text = content.strip()
    if not text:
        raise HTTPException(400, "메시지를 입력해주세요.")

    msg = ChatMessage(room_id=room.id, sender_id=me.id, message_type="text", content=text)
    db.add(msg)
    db.flush()
    room.last_message_at = msg.created_at
    member.last_read_message_id = msg.id  # 내가 보낸 메시지는 읽음 처리
    db.commit()
    db.refresh(msg)

    out = to_message_out(msg, client_id=client_id)
    targets = member_ids(db, room.id)
    realtime.publish("message:new", targets, room_id=room.id, message=_dump(out))
    _push_new_message(db, room, me, text, targets)
    return out


# ── 이미지 전송 ──────────────────────────────────────────────────────────
IMAGE_MAX_BYTES = 10 * 1024 * 1024
# 확장자는 사용자 파일명이 아닌 실제 이미지 포맷으로 결정 (위장 파일 차단)
_IMAGE_FORMATS = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp", "GIF": ".gif"}


def _inspect_image(data: bytes) -> tuple[str, int, int]:
    """Pillow 로 실제 이미지인지 검증 → (확장자, 너비, 높이)"""
    from io import BytesIO

    from PIL import Image, UnidentifiedImageError

    try:
        with Image.open(BytesIO(data)) as img:
            fmt = (img.format or "").upper()
            width, height = img.size
            img.verify()
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(400, "이미지 파일을 읽을 수 없습니다.")
    ext = _IMAGE_FORMATS.get(fmt)
    if not ext:
        raise HTTPException(400, "jpg, png, webp, gif 이미지만 보낼 수 있습니다.")
    return ext, width, height


def send_image(
    db: Session, room_id: int, me: User, data: bytes, client_id: Optional[str]
) -> ChatMessageOut:
    import uuid
    from pathlib import Path

    member = get_membership(db, room_id, me.id)
    room = member.room
    if not data:
        raise HTTPException(400, "빈 파일입니다.")
    if len(data) > IMAGE_MAX_BYTES:
        raise HTTPException(400, "이미지는 10MB 이하만 보낼 수 있습니다.")
    ext, width, height = _inspect_image(data)

    rel_dir = Path("chat") / str(room.id)
    filename = f"{uuid.uuid4().hex}{ext}"
    save_dir = Path(settings.UPLOAD_DIR) / rel_dir
    save_dir.mkdir(parents=True, exist_ok=True)
    (save_dir / filename).write_bytes(data)

    msg = ChatMessage(
        room_id=room.id,
        sender_id=me.id,
        message_type="image",
        content="",
        attachment_url=f"/uploads/{rel_dir.as_posix()}/{filename}",
        attachment_width=width,
        attachment_height=height,
    )
    db.add(msg)
    db.flush()
    room.last_message_at = msg.created_at
    member.last_read_message_id = msg.id
    db.commit()
    db.refresh(msg)

    out = to_message_out(msg, client_id=client_id)
    targets = member_ids(db, room.id)
    realtime.publish("message:new", targets, room_id=room.id, message=_dump(out))
    _push_new_message(db, room, me, "사진을 보냈습니다.", targets)
    return out


# ── 메시지 수정 / 수정 이력 ───────────────────────────────────────────────
def edit_message(
    db: Session, room_id: int, message_id: int, me: User, content: str
) -> ChatMessageOut:
    get_membership(db, room_id, me.id)
    msg = db.execute(
        select(ChatMessage)
        .options(joinedload(ChatMessage.sender))
        .where(ChatMessage.id == message_id, ChatMessage.room_id == room_id)
    ).scalar_one_or_none()
    if msg is None:
        raise HTTPException(404, "메시지를 찾을 수 없습니다.")
    if msg.sender_id != me.id:
        raise HTTPException(403, "내가 보낸 메시지만 수정할 수 있습니다.")
    if msg.message_type != "text":
        raise HTTPException(400, "텍스트 메시지만 수정할 수 있습니다.")
    if msg.deleted_at is not None:
        raise HTTPException(400, "삭제된 메시지는 수정할 수 없습니다.")

    text = content.strip()
    if not text:
        raise HTTPException(400, "메시지를 입력해주세요.")
    if text == msg.content:
        return to_message_out(msg)

    # 수정 직전 내용을 이력으로 보관 (해당 내용이 유효했던 시작 시각 = 직전 수정 시각 또는 작성 시각)
    db.add(
        ChatMessageEdit(
            message_id=msg.id,
            previous_content=msg.content,
            edited_at=msg.edited_at or msg.created_at,
        )
    )
    msg.content = text
    msg.edited_at = now_kst()
    db.commit()
    db.refresh(msg)

    out = to_message_out(msg)
    realtime.publish(
        "message:updated", member_ids(db, room_id), room_id=room_id, message=_dump(out)
    )
    return out


def message_history(db: Session, room_id: int, message_id: int, me: User):
    from app.modules.chat.schemas import ChatMessageHistory, ChatMessageVersion

    if not is_super_admin(me):
        raise HTTPException(403, "수정 이력은 최고 관리자만 볼 수 있습니다.")
    get_membership(db, room_id, me.id)
    msg = db.get(ChatMessage, message_id)
    if not msg or msg.room_id != room_id:
        raise HTTPException(404, "메시지를 찾을 수 없습니다.")

    versions = [
        ChatMessageVersion(content=e.previous_content, created_at=_naive_kst(e.edited_at))
        for e in msg.edits
    ]
    versions.append(
        ChatMessageVersion(
            content=msg.content,
            created_at=_naive_kst(msg.edited_at or msg.created_at),
            is_current=True,
        )
    )
    return ChatMessageHistory(message_id=msg.id, versions=versions)


def delete_message(db: Session, room_id: int, message_id: int, me: User) -> None:
    get_membership(db, room_id, me.id)
    msg = db.get(ChatMessage, message_id)
    if not msg or msg.room_id != room_id:
        raise HTTPException(404, "메시지를 찾을 수 없습니다.")
    if msg.sender_id != me.id:
        raise HTTPException(403, "내가 보낸 메시지만 삭제할 수 있습니다.")
    if msg.deleted_at is None:
        msg.deleted_at = now_kst()
        db.commit()
        realtime.publish(
            "message:deleted", member_ids(db, room_id), room_id=room_id, message_id=message_id
        )


def _dump(out: ChatMessageOut) -> dict:
    return out.model_dump(mode="json")


# ─────────────────────────────────────────────
# 웹 푸시 (방별 알림 설정 반영)
# ─────────────────────────────────────────────
def _push_new_message(
    db: Session, room: ChatRoom, sender: User, text: str, targets: list[int]
) -> None:
    if not settings.VAPID_PRIVATE_KEY or not settings.VAPID_PUBLIC_KEY:
        return
    recipients = [uid for uid in targets if uid != sender.id]
    if not recipients:
        return

    enabled = set(
        db.execute(
            select(ChatRoomMember.user_id).where(
                ChatRoomMember.room_id == room.id,
                ChatRoomMember.user_id.in_(recipients),
                ChatRoomMember.notify_enabled.is_(True),
            )
        ).scalars()
    )
    # 지금 그 방을 보고 있는 사람에게는 보내지 않는다
    viewing = realtime.get_viewing_rooms(list(enabled))
    final = [uid for uid in enabled if viewing.get(uid) != str(room.id)]
    if not final:
        return

    subs = db.execute(
        select(PushSubscription).where(PushSubscription.user_id.in_(final))
    ).scalars()

    title = room.name if room.name else f"{sender.name}"
    body_prefix = f"{sender.name}: " if (room.is_global or room.name) else ""
    payload = json.dumps(
        {
            "title": title,
            "body": f"{body_prefix}{text[:120]}",
            "link": f"/chat/{room.id}",
            "tag": f"chat-{room.id}",
        },
        ensure_ascii=False,
    )
    for sub in subs:
        _push_executor.submit(
            _send_push,
            subscription_id=sub.id,
            user_id=sub.user_id,
            subscription_info={
                "endpoint": sub.endpoint,
                "keys": {"p256dh": sub.p256dh, "auth": sub.auth},
            },
            payload=payload,
        )
