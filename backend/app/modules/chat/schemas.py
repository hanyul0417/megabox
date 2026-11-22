from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class ChatUser(BaseModel):
    id: int
    name: str
    position: str
    gender: Optional[str] = None
    profile_image: Optional[str] = None


class ChatMember(ChatUser):
    last_read_message_id: int = 0
    is_owner: bool = False


class ChatMessageOut(BaseModel):
    id: int
    room_id: int
    sender: Optional[ChatUser] = None
    message_type: str
    content: str
    is_deleted: bool = False
    created_at: datetime
    client_id: Optional[str] = None


class ChatMessagePage(BaseModel):
    items: List[ChatMessageOut]
    has_more: bool


class ChatLastMessage(BaseModel):
    id: int
    message_type: str
    content: str
    sender_name: Optional[str] = None
    is_deleted: bool = False
    created_at: datetime


class ChatRoomSummary(BaseModel):
    id: int
    name: str
    custom_name: Optional[str] = None
    is_global: bool
    is_owner: bool
    member_count: int
    unread_count: int
    notify_enabled: bool
    is_pinned: bool = False
    last_message: Optional[ChatLastMessage] = None
    last_message_at: Optional[datetime] = None
    member_preview: List[ChatUser] = []


class ChatRoomDetail(ChatRoomSummary):
    members: List[ChatMember]


class ChatRoomCreate(BaseModel):
    name: Optional[str] = Field(default=None, max_length=100)
    member_ids: List[int] = Field(..., min_length=1, max_length=200)


class ChatRoomUpdate(BaseModel):
    name: Optional[str] = Field(default=None, max_length=100)


class ChatInvite(BaseModel):
    user_ids: List[int] = Field(..., min_length=1, max_length=200)


class ChatNotificationUpdate(BaseModel):
    enabled: bool


class ChatPinUpdate(BaseModel):
    pinned: bool


class ChatMessageCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)
    client_id: Optional[str] = Field(default=None, max_length=64)


class ChatReadUpdate(BaseModel):
    last_message_id: int = Field(..., ge=0)


class ChatUnreadCount(BaseModel):
    count: int
