"""채팅 API — /api/chat"""
from __future__ import annotations

import asyncio
import json
import logging
from typing import Optional

import jwt
from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    WebSocket,
    WebSocketDisconnect,
)
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SessionLocal, get_db
from app.core.redis import RedisKeys, get_redis
from app.core.security import get_current_user
from app.modules.auth.models import StatusEnum, User
from app.modules.chat import realtime, services
from app.modules.chat.models import ChatRoomMember
from app.modules.chat.schemas import (
    ChatInvite,
    ChatMessageCreate,
    ChatMessageHistory,
    ChatMessageOut,
    ChatMessagePage,
    ChatMessageUpdate,
    ChatNotificationUpdate,
    ChatPinUpdate,
    ChatReadUpdate,
    ChatRoomCreate,
    ChatRoomDetail,
    ChatRoomSummary,
    ChatRoomUpdate,
    ChatUnreadCount,
    ChatUser,
)
from app.utils.permission_utils import is_system

logger = logging.getLogger(__name__)

router = APIRouter()


def _chat_user(user: User = Depends(get_current_user)) -> User:
    if is_system(user):
        raise HTTPException(403, "출근용 계정은 채팅을 사용할 수 없습니다.")
    return user


# ─────────────────────────────────────────────
# REST
# ─────────────────────────────────────────────
@router.get("/rooms", response_model=list[ChatRoomSummary], summary="내 채팅방 목록")
def get_rooms(db: Session = Depends(get_db), me: User = Depends(_chat_user)):
    return services.list_rooms(db, me)


@router.post("/rooms", response_model=ChatRoomDetail, summary="채팅방 만들기")
def create_room(
    payload: ChatRoomCreate, db: Session = Depends(get_db), me: User = Depends(_chat_user)
):
    room_id = services.create_room(db, me, payload.name, payload.member_ids)
    return services.room_detail(db, room_id, me)


@router.get("/rooms/{room_id}", response_model=ChatRoomDetail, summary="채팅방 상세")
def get_room(room_id: int, db: Session = Depends(get_db), me: User = Depends(_chat_user)):
    return services.room_detail(db, room_id, me)


@router.patch("/rooms/{room_id}", response_model=ChatRoomDetail, summary="채팅방 이름 변경")
def update_room(
    room_id: int,
    payload: ChatRoomUpdate,
    db: Session = Depends(get_db),
    me: User = Depends(_chat_user),
):
    services.update_room(db, room_id, me, payload.name)
    return services.room_detail(db, room_id, me)


@router.post("/rooms/{room_id}/invite", response_model=ChatRoomDetail, summary="채팅방 초대")
def invite(
    room_id: int,
    payload: ChatInvite,
    db: Session = Depends(get_db),
    me: User = Depends(_chat_user),
):
    services.invite(db, room_id, me, payload.user_ids)
    return services.room_detail(db, room_id, me)


@router.post("/rooms/{room_id}/leave", summary="채팅방 나가기")
def leave(room_id: int, db: Session = Depends(get_db), me: User = Depends(_chat_user)):
    services.leave(db, room_id, me)
    return {"success": True}


@router.patch(
    "/rooms/{room_id}/notification", response_model=ChatRoomDetail, summary="방별 알림 설정"
)
def set_notification(
    room_id: int,
    payload: ChatNotificationUpdate,
    db: Session = Depends(get_db),
    me: User = Depends(_chat_user),
):
    services.set_notification(db, room_id, me, payload.enabled)
    return services.room_detail(db, room_id, me)


@router.patch("/rooms/{room_id}/pin", response_model=ChatRoomDetail, summary="채팅방 상단 고정/해제")
def set_pin(
    room_id: int,
    payload: ChatPinUpdate,
    db: Session = Depends(get_db),
    me: User = Depends(_chat_user),
):
    services.set_pinned(db, room_id, me, payload.pinned)
    return services.room_detail(db, room_id, me)


@router.get(
    "/rooms/{room_id}/messages", response_model=ChatMessagePage, summary="메시지 목록 (위로 페이지네이션)"
)
def get_messages(
    room_id: int,
    before_id: Optional[int] = Query(default=None, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    me: User = Depends(_chat_user),
):
    items, has_more = services.list_messages(db, room_id, me, before_id, limit)
    return ChatMessagePage(items=items, has_more=has_more)


@router.post("/rooms/{room_id}/messages", response_model=ChatMessageOut, summary="메시지 보내기")
def send_message(
    room_id: int,
    payload: ChatMessageCreate,
    db: Session = Depends(get_db),
    me: User = Depends(_chat_user),
):
    return services.send_message(db, room_id, me, payload.content, payload.client_id)


@router.post("/rooms/{room_id}/images", response_model=ChatMessageOut, summary="이미지 보내기")
async def send_image(
    room_id: int,
    file: UploadFile = File(...),
    client_id: Optional[str] = Form(default=None, max_length=64),
    db: Session = Depends(get_db),
    me: User = Depends(_chat_user),
):
    # 최대 크기 + 1 바이트만 읽어 초과 여부 판단 (대용량 업로드로 메모리 고갈 방지)
    data = await file.read(services.IMAGE_MAX_BYTES + 1)
    return await asyncio.to_thread(services.send_image, db, room_id, me, data, client_id)


@router.patch(
    "/rooms/{room_id}/messages/{message_id}", response_model=ChatMessageOut, summary="메시지 수정"
)
def edit_message(
    room_id: int,
    message_id: int,
    payload: ChatMessageUpdate,
    db: Session = Depends(get_db),
    me: User = Depends(_chat_user),
):
    return services.edit_message(db, room_id, message_id, me, payload.content)


@router.get(
    "/rooms/{room_id}/messages/{message_id}/history",
    response_model=ChatMessageHistory,
    summary="메시지 수정 이력 (최고 관리자 전용)",
)
def message_history(
    room_id: int,
    message_id: int,
    db: Session = Depends(get_db),
    me: User = Depends(_chat_user),
):
    return services.message_history(db, room_id, message_id, me)


@router.delete("/rooms/{room_id}/messages/{message_id}", summary="메시지 삭제 (보낸 사람)")
def delete_message(
    room_id: int,
    message_id: int,
    db: Session = Depends(get_db),
    me: User = Depends(_chat_user),
):
    services.delete_message(db, room_id, message_id, me)
    return {"success": True}


@router.post("/rooms/{room_id}/read", summary="읽음 처리")
def mark_read(
    room_id: int,
    payload: ChatReadUpdate,
    db: Session = Depends(get_db),
    me: User = Depends(_chat_user),
):
    last_read = services.mark_read(db, room_id, me, payload.last_message_id)
    return {"last_read_message_id": last_read}


@router.get("/unread-count", response_model=ChatUnreadCount, summary="안 읽은 채팅 수 (전체)")
def unread_count(db: Session = Depends(get_db), me: User = Depends(_chat_user)):
    return ChatUnreadCount(count=services.total_unread(db, me))


@router.get("/users", response_model=list[ChatUser], summary="초대 가능한 직원 목록")
def users(
    q: Optional[str] = Query(default=None, max_length=50),
    db: Session = Depends(get_db),
    me: User = Depends(_chat_user),
):
    return services.search_users(db, me, q)


# ─────────────────────────────────────────────
# WebSocket — /api/chat/ws
#   1) 연결 후 10초 안에 {"type":"auth","token":"<access token>"} 전송 (URL에 토큰 노출 방지)
#   2) 이후 클라이언트 → 서버: ping / view / typing
#   3) 서버 → 클라이언트: message:new, message:deleted, room:read, room:updated, room:removed, typing
# ─────────────────────────────────────────────
WS_AUTH_TIMEOUT = 10


async def _authenticate(token: str) -> Optional[tuple[int, str]]:
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
    except jwt.PyJWTError:
        return None
    sub, jti = payload.get("sub"), payload.get("jti")
    if not sub:
        return None
    if jti and await get_redis().exists(RedisKeys.blacklist(jti)):
        return None

    db = SessionLocal()
    try:
        user = db.get(User, int(sub))
        if (
            not user
            or not user.is_active
            or user.status != StatusEnum.approved
            or user.deleted_at is not None
            or is_system(user)
        ):
            return None
        return user.id, user.name
    finally:
        db.close()


def _room_member_ids_if_member(room_id: int, user_id: int) -> Optional[list[int]]:
    db = SessionLocal()
    try:
        is_member = db.execute(
            select(ChatRoomMember.id).where(
                ChatRoomMember.room_id == room_id, ChatRoomMember.user_id == user_id
            )
        ).first()
        if not is_member:
            return None
        return services.member_ids(db, room_id)
    finally:
        db.close()


@router.websocket("/ws")
async def chat_ws(ws: WebSocket):
    await ws.accept()
    try:
        first = await asyncio.wait_for(ws.receive_json(), timeout=WS_AUTH_TIMEOUT)
    except (asyncio.TimeoutError, WebSocketDisconnect, ValueError, json.JSONDecodeError):
        await ws.close(code=4401)
        return

    auth = None
    if isinstance(first, dict) and first.get("type") == "auth" and first.get("token"):
        auth = await _authenticate(str(first["token"]))
    if auth is None:
        await ws.send_json({"type": "auth:error"})
        await ws.close(code=4401)
        return

    user_id, user_name = auth
    redis = get_redis()
    realtime.manager.add(user_id, ws)
    await ws.send_json({"type": "auth:ok", "user_id": user_id})

    try:
        while True:
            data = await ws.receive_json()
            if not isinstance(data, dict):
                continue
            kind = data.get("type")

            if kind == "ping":
                # 보고 있는 방 TTL 연장
                await redis.expire(realtime.viewing_key(user_id), realtime.VIEWING_TTL_SECONDS)
                await ws.send_json({"type": "pong"})

            elif kind == "view":
                room_id = data.get("room_id")
                if isinstance(room_id, int) and room_id > 0:
                    await redis.set(
                        realtime.viewing_key(user_id), str(room_id), ex=realtime.VIEWING_TTL_SECONDS
                    )
                else:
                    await redis.delete(realtime.viewing_key(user_id))

            elif kind == "typing":
                room_id = data.get("room_id")
                if not isinstance(room_id, int):
                    continue
                targets = await asyncio.to_thread(_room_member_ids_if_member, room_id, user_id)
                if not targets:
                    continue
                await asyncio.to_thread(
                    realtime.publish,
                    "typing",
                    [t for t in targets if t != user_id],
                    room_id=room_id,
                    user_id=user_id,
                    name=user_name,
                )
    except (WebSocketDisconnect, RuntimeError):
        pass
    except Exception:
        logger.exception("채팅 소켓 오류 (user_id=%s)", user_id)
    finally:
        remaining = realtime.manager.remove(user_id, ws)
        if remaining == 0:
            try:
                await redis.delete(realtime.viewing_key(user_id))
            except Exception:
                pass
