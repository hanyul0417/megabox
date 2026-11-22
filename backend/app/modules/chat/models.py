"""채팅방 (실시간) — 기존 쪽지(message)와 별개 모듈"""
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.core.config import now_kst
from app.core.database import Base


class ChatRoom(Base):
    __tablename__ = "chat_room"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=True, comment="방 이름 (NULL이면 참여자 이름으로 표시)")
    is_global = Column(Boolean, nullable=False, default=False, index=True, comment="전체 채팅방 여부")
    # 전체 채팅방은 'global' 고정값 — UNIQUE 로 다중 워커 동시 생성 시 중복 방지 (일반 방은 NULL)
    singleton_key = Column(String(20), nullable=True, unique=True)
    created_by = Column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, comment="방장"
    )
    created_at = Column(DateTime, nullable=False, default=now_kst)
    last_message_at = Column(DateTime, nullable=True, index=True)

    members = relationship(
        "ChatRoomMember", back_populates="room", cascade="all, delete-orphan"
    )


class ChatRoomMember(Base):
    __tablename__ = "chat_room_member"
    __table_args__ = (UniqueConstraint("room_id", "user_id", name="uq_chat_room_member"),)

    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(
        Integer, ForeignKey("chat_room.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    notify_enabled = Column(Boolean, nullable=False, default=True, comment="방별 알림 설정")
    pinned_at = Column(DateTime, nullable=True, comment="상단 고정 시각 (NULL=고정 안 함)")
    last_read_message_id = Column(Integer, nullable=False, default=0, comment="마지막으로 읽은 메시지 ID")
    joined_after_message_id = Column(
        Integer, nullable=False, default=0, comment="입장 시점의 마지막 메시지 ID (이전 대화는 숨김)"
    )
    joined_at = Column(DateTime, nullable=False, default=now_kst)

    room = relationship("ChatRoom", back_populates="members")
    user = relationship("User")


class ChatMessage(Base):
    __tablename__ = "chat_message"
    __table_args__ = (Index("ix_chat_message_room_id_id", "room_id", "id"),)

    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(
        Integer, ForeignKey("chat_room.id", ondelete="CASCADE"), nullable=False
    )
    sender_id = Column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    message_type = Column(String(20), nullable=False, default="text", comment="text | image | system")
    content = Column(Text, nullable=False)
    attachment_url = Column(String(255), nullable=True, comment="이미지 경로 (/uploads/chat/...)")
    attachment_width = Column(Integer, nullable=True)
    attachment_height = Column(Integer, nullable=True)
    created_at = Column(DateTime, nullable=False, default=now_kst)
    edited_at = Column(DateTime, nullable=True, comment="마지막 수정 시각")
    deleted_at = Column(DateTime, nullable=True)

    sender = relationship("User")
    edits = relationship(
        "ChatMessageEdit",
        back_populates="message",
        cascade="all, delete-orphan",
        order_by="ChatMessageEdit.id",
    )


class ChatMessageEdit(Base):
    """메시지 수정 이력 — 수정 직전 내용을 보관 (슈퍼관리자만 열람)"""
    __tablename__ = "chat_message_edit"

    id = Column(Integer, primary_key=True, index=True)
    message_id = Column(
        Integer, ForeignKey("chat_message.id", ondelete="CASCADE"), nullable=False, index=True
    )
    previous_content = Column(Text, nullable=False)
    edited_at = Column(DateTime, nullable=False, default=now_kst, comment="이 내용이 바뀐 시각")

    message = relationship("ChatMessage", back_populates="edits")
