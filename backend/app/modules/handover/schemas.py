from datetime import date, datetime
from typing import Annotated, Optional

from pydantic import BaseModel, ConfigDict, StringConstraints

NoteContent = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)
]
CommentContent = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)
]


class HandoverNoteRequest(BaseModel):
    handover_date: date
    content: NoteContent
    is_important: bool = False


class HandoverCommentRequest(BaseModel):
    content: CommentContent


class HandoverCompleteRequest(BaseModel):
    completed: bool


class HandoverReadRequest(BaseModel):
    read: bool


class HandoverAdminResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class HandoverCommentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    author_id: Optional[int]
    author_name: str
    content: str
    created_at: datetime
    edited_at: Optional[datetime]


class HandoverNoteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    handover_date: date
    author_id: Optional[int]
    author_name: str
    content: str
    is_important: bool
    completed_at: Optional[datetime]
    completed_by_name: Optional[str]
    created_at: datetime
    edited_at: Optional[datetime]
    read_user_ids: list[int]
    comments: list[HandoverCommentResponse]
