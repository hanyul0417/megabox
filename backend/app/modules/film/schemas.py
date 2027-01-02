from datetime import date
from typing import Annotated, Literal, Self

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    NaiveDatetime,
    StringConstraints,
    model_validator,
)

from app.core.config import settings

HALL_COUNTS = {"안산중앙": 6, "진천": 4}
HALL_COUNT = HALL_COUNTS.get(settings.STORE_NAME, 6)

Settlement = Literal["monthly", "weekly"]
# 빈 값이면 배급사에 정해 둔 방식을 따른다
FilmSettlementMode = Literal["", "monthly", "weekly"]
# 주정산 시작 요일 0=월 ~ 6=일
Weekday = Annotated[int, Field(ge=0, le=6)]
Seconds = Annotated[int, Field(gt=0, lt=10 * 3600)]


def _text(max_length: int):
    return Annotated[str, StringConstraints(strip_whitespace=True, max_length=max_length)]


class FilmRequest(BaseModel):
    release_date: date | None = None
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
    file_title: _text(300) = ""
    kind: _text(50) = ""
    rating: _text(20) = ""
    running_seconds: Seconds | None = None
    ending_seconds: Seconds | None = None
    minus_minutes: int | None = Field(None, ge=0, le=60)
    halls: list[Annotated[int, Field(ge=1, le=HALL_COUNT)]] = []
    # 소수점 한 자리 (5.0)
    sound: Annotated[str, StringConstraints(pattern=r"^(\d\.\d|10\.0)$")] = "5.0"
    screen_format: Literal["", "scope", "flat"] = ""
    cookie_count: int | None = Field(None, ge=0, le=9)
    has_kdm: bool = False
    kdm_start: NaiveDatetime | None = None
    kdm_end: NaiveDatetime | None = None
    memo: _text(1000) = ""
    distributor: _text(100) = ""
    settlement: FilmSettlementMode = ""
    settlement_day: Weekday = 0

    @model_validator(mode="after")
    def _normalize(self) -> Self:
        self.halls = sorted(set(self.halls))
        if not self.has_kdm:
            self.kdm_start = self.kdm_end = None
        return self


FilmIds = Annotated[list[int], Field(min_length=1, max_length=500)]


class FilmBulkUpdateRequest(BaseModel):
    """보낸 항목만 바꾼다"""

    ids: FilmIds
    distributor: _text(100) = ""
    settlement: FilmSettlementMode = ""
    settlement_day: Weekday = 0
    # null 이면 다시 상영 중으로 되돌린다
    ended_on: date | None = None


class FilmBulkDeleteRequest(BaseModel):
    ids: FilmIds


class SettlementRequest(BaseModel):
    # 주의 첫날
    weeks: Annotated[list[date], Field(min_length=1, max_length=500)]
    done: bool


class SettlementWeek(BaseModel):
    start: date
    done: bool


class FilmResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    release_date: date | None
    title: str
    file_title: str
    kind: str
    rating: str
    running_seconds: int | None
    ending_seconds: int | None
    minus_minutes: int | None
    halls: list[int]
    sound: str
    screen_format: str
    cookie_count: int | None
    has_kdm: bool
    kdm_start: NaiveDatetime | None
    kdm_end: NaiveDatetime | None
    memo: str
    distributor: str
    settlement: FilmSettlementMode
    settlement_day: int
    ended_on: date | None
    # 배급사 설정까지 반영한 결과
    is_weekly: bool = False
    # 배급사 설정까지 반영한 주정산 시작 요일
    week_day: int = 0
    # 주정산 영화에서 이미 끝난 주 (오래된 순)
    weeks: list[SettlementWeek] = []


class FilmDistributor(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    settlement: Settlement
    settlement_day: int
    bank: str
    account_number: str
    manager: str
    email: str
    phone: str


class FilmListResponse(BaseModel):
    # 지점의 상영관 수
    hall_count: int
    films: list[FilmResponse]
    # 경리 > 배급사에 등록된 곳
    distributors: list[FilmDistributor]
