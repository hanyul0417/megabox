from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

RequestKind = Literal["feature", "change", "bug"]
Urgency = Literal["low", "normal", "urgent"]
RequestStatus = Literal["received", "reviewing", "developing", "done", "hold", "rejected"]


class _Body(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)


class DevRequestBody(_Body):
    title: str = Field(min_length=1, max_length=100)
    kind: RequestKind
    screen: str = Field("", max_length=100)
    content: str = Field(min_length=1, max_length=5000)
    urgency: Urgency = "normal"
    desired_date: date | None = None


class StatusBody(_Body):
    status: RequestStatus
    reason: str = Field("", max_length=500)
    due_date: date | None = None

    @model_validator(mode="after")
    def require_reason(self):
        if self.status not in ("hold", "rejected"):
            self.reason = ""
        elif not self.reason:
            raise ValueError("보류나 반려는 사유를 입력해주세요.")
        return self


class MessageBody(_Body):
    content: str = Field(min_length=1, max_length=2000)


class ReadBody(BaseModel):
    message_id: int = Field(ge=1)


class FileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    filename: str
    size: int
    is_image: bool


class DevRequestResponse(BaseModel):
    id: int
    branch: str
    author_name: str
    title: str
    kind: RequestKind
    screen: str
    content: str
    urgency: Urgency
    desired_date: date | None
    status: RequestStatus
    status_reason: str
    due_date: date | None
    created_at: datetime
    files: list[FileResponse]
    unread: int
    can_edit: bool
    can_change_status: bool


class PersonResponse(BaseModel):
    user_id: int
    branch: str
    name: str
    gender: str | None
    photo: str | None = Field(description="프로필 사진 파일명")


class RoomBody(BaseModel):
    user_id: int = Field(ge=1, description="상대 지점 관리자")


class RoomCreatedResponse(BaseModel):
    thread_id: int


class RoomResponse(BaseModel):
    thread_id: int
    person: PersonResponse | None = Field(description="1:1 상대. 전체 채팅이면 null")
    unread: int
    last_sender: str | None
    last_content: str | None
    last_at: datetime | None


class MessageResponse(BaseModel):
    id: int
    kind: Literal["text", "file", "status"]
    branch: str
    sender_name: str
    sender_gender: str | None
    sender_photo: str | None
    content: str
    file: FileResponse | None
    is_mine: bool
    is_deleted: bool
    created_at: datetime


class MessageListResponse(BaseModel):
    messages: list[MessageResponse]
    has_more: bool
    other_read_id: int | None = Field(description="1:1 상대가 마지막으로 읽은 메시지")


class UnreadResponse(BaseModel):
    requests: int = Field(description="확인할 의뢰 수")
    chat: int = Field(description="전체 채팅과 내 1:1 채팅의 읽지 않은 메시지 수")
