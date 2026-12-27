from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints


def _text(max_length: int, min_length: int = 0):
    return Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length),
    ]


class StaffResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    position: str


class FoundItemRequest(BaseModel):
    found_date: date
    place: _text(100, 1)
    item: _text(500, 1)
    # 수정할 때 비우면 기존 습득자를 그대로 둔다 (퇴사한 직원)
    finder_id: int | None = None


class ReturnRequest(BaseModel):
    handler_id: int
    receiver_name: _text(50) = ""
    receiver_phone: _text(30) = ""


class FoundItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    found_date: date
    place: str
    item: str
    finder_name: str
    returned_at: datetime | None
    receiver_name: str
    receiver_phone: str
    handler_name: str


class LostReportRequest(BaseModel):
    lost_date: date
    customer_name: _text(50, 1)
    phone: _text(30, 1)
    place: _text(100) = ""
    item: _text(100, 1)
    detail: _text(1000) = ""


class ResolveRequest(BaseModel):
    resolved: bool


class LostReportResponse(LostReportRequest):
    model_config = ConfigDict(from_attributes=True)

    id: int
    resolved_at: datetime | None
