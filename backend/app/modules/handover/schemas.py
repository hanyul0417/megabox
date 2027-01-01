from datetime import date, datetime
from typing import Annotated, Optional, Self

from pydantic import BaseModel, ConfigDict, StringConstraints, model_validator

NoteContent = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)
]
CommentContent = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)
]
PartName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20)
]
HexColor = Annotated[str, StringConstraints(to_lower=True, pattern=r"^#[0-9a-fA-F]{6}$")]


class HandoverNoteRequest(BaseModel):
    handover_date: date
    content: NoteContent
    is_important: bool = False
    part: Optional[PartName] = None
    # 전체 확인 또는 확인할 사람 중 하나를 반드시 정한다
    confirm_all: bool = False
    confirm_user_ids: list[int] = []

    @property
    def has_assignment(self) -> bool:
        """파트와 확인할 사람을 보냈는지. 이 항목이 없던 이전 화면은 보내지 않는다"""
        return bool(self.model_fields_set & {"part", "confirm_all", "confirm_user_ids"})

    @model_validator(mode="after")
    def check_assignment(self) -> Self:
        if self.has_assignment:
            if self.part is None:
                raise ValueError("파트를 선택해 주세요.")
            if self.confirm_all == bool(self.confirm_user_ids):
                raise ValueError("확인할 사람을 지정해 주세요.")
        return self


class HandoverPartRequest(BaseModel):
    name: PartName


class HandoverCommentRequest(BaseModel):
    content: CommentContent


class HandoverDateRequest(BaseModel):
    handover_date: date


class HandoverCompleteRequest(BaseModel):
    completed: bool


class HandoverReadRequest(BaseModel):
    read: bool


class HandoverColorRequest(BaseModel):
    color: HexColor


class HandoverAdminResponse(BaseModel):
    id: int
    name: str
    color: Optional[str]  # 직접 고르지 않았으면 None


class HandoverPartResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Optional[int]  # 기본 파트는 None (삭제할 수 없음)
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
    part: Optional[str]
    confirm_all: bool
    confirm_user_ids: list[int]
    completed_at: Optional[datetime]
    completed_by_name: Optional[str]
    created_at: datetime
    edited_at: Optional[datetime]
    read_user_ids: list[int]
    comments: list[HandoverCommentResponse]
