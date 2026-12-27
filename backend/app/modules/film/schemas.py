from datetime import date
from typing import Annotated, Literal, Self

from pydantic import (
    AfterValidator,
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

Seconds = Annotated[int, Field(gt=0, lt=10 * 3600)]


def _text(max_length: int):
    return Annotated[str, StringConstraints(strip_whitespace=True, max_length=max_length)]


class FilmRequest(BaseModel):
    release_date: date | None = None
    # 엑셀에서 읽은 영화명과 같게 공백을 정리해야 마이너스 시간이 연결된다
    title: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=200),
        AfterValidator(lambda title: " ".join(title.split())),
    ]
    file_title: _text(300) = ""
    kind: _text(50) = ""
    rating: _text(20) = ""
    running_seconds: Seconds | None = None
    ending_seconds: Seconds | None = None
    minus_minutes: int | None = Field(None, ge=0, le=60)
    halls: list[Annotated[int, Field(ge=1, le=HALL_COUNT)]] = []
    sound: _text(50) = ""
    screen_format: Literal["", "scope", "flat"] = ""
    cookie_count: int | None = Field(None, ge=0, le=9)
    has_kdm: bool = False
    kdm_start: NaiveDatetime | None = None
    kdm_end: NaiveDatetime | None = None
    memo: _text(1000) = ""

    @model_validator(mode="after")
    def _normalize(self) -> Self:
        self.halls = sorted(set(self.halls))
        if not self.has_kdm:
            self.kdm_start = self.kdm_end = None
        return self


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
    minus_minutes: int | None = None
    halls: list[int]
    sound: str
    screen_format: str
    cookie_count: int | None
    has_kdm: bool
    kdm_start: NaiveDatetime | None
    kdm_end: NaiveDatetime | None
    memo: str


class FilmListResponse(BaseModel):
    # 지점의 상영관 수
    hall_count: int
    films: list[FilmResponse]
