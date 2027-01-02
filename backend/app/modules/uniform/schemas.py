from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

UniformItem = Literal["hat", "belt", "top", "short_sleeve", "bottom", "necktie"]


class UniformUpdate(BaseModel):
    hat:                 str | None = None
    belt:                str | None = None
    top_style:           str | None = None
    top_size:            str | None = None
    short_sleeve_style:  str | None = None
    short_sleeve_size:   str | None = None
    bottom_style:        str | None = None
    bottom_size:         str | None = None
    necktie:             str | None = None


class HoldingOut(BaseModel):
    item:      UniformItem
    label:     str  # 모자 / 멜빵 / 긴팔 / 반팔 / 하의 / 넥타이
    style:     str
    size:      str | None
    issued_on: date | None


class ReturnOut(HoldingOut):
    id:          int
    returned_on: date


class MyUniformOut(BaseModel):
    holdings: list[HoldingOut]
    returns:  list[ReturnOut]


class UniformWithUserOut(UniformUpdate, MyUniformOut):
    user_id:   int
    name:      str
    position:  str
    gender:    str | None = None
    is_active: bool


class IssueRequest(BaseModel):
    item_key:  str
    issued_on: date | None = None


class ReturnRequest(BaseModel):
    returned_on: date


class UniformStockUpdate(BaseModel):
    quantity: int = Field(ge=0, le=9999, description="보유 재고 수량")


class UniformStockBulkItem(UniformStockUpdate):
    item_key: str


class UniformStockOut(BaseModel):
    item_key:  str
    item:      UniformItem
    category:  str  # 모자 / 멜빵 / 긴팔 / 반팔 / 하의 / 넥타이
    variant:   str  # 헌팅캡 / 체크 남 100 / 여 55
    style:     str
    size:      str | None
    quantity:  int  # 보유 재고
    issued:    int  # 지급 수량 (계산값)
    remaining: int  # 잔여 = quantity - issued
