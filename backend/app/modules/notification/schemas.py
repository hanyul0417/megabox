from datetime import datetime, timezone
from typing import List, Optional

from pydantic import BaseModel, field_validator


class NotificationOut(BaseModel):
    id: int
    title: str
    body: str
    link: Optional[str] = None
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}

    @field_validator("created_at")
    @classmethod
    def _assume_utc(cls, v: datetime) -> datetime:
        # DB에는 datetime.utcnow(naive UTC)로 저장되므로 UTC 타임존을 명시해
        # 프론트가 로컬(KST) 시간으로 오해석하지 않도록 한다.
        return v.replace(tzinfo=timezone.utc) if v.tzinfo is None else v


class NotificationListResponse(BaseModel):
    items: List[NotificationOut]
    unread_count: int


class UnreadCountResponse(BaseModel):
    unread_count: int


class PushSubscriptionKeys(BaseModel):
    p256dh: str
    auth: str


class PushSubscriptionCreate(BaseModel):
    endpoint: str
    keys: PushSubscriptionKeys


class PushUnsubscribeRequest(BaseModel):
    endpoint: str


class VapidPublicKeyResponse(BaseModel):
    public_key: Optional[str] = None
