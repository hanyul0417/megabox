from datetime import date
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class UsherShow(BaseModel):
    play_date: date
    movie: str
    kind: str  # "2D(자막)"
    rating: str  # "12세이상관람가"
    is_adult: bool  # 청소년관람불가
    is_dubbed: bool  # 더빙
    hall: str  # "4관"
    # 상영일 0시부터 센 분. 자정을 넘기면 1440 이상 (25:45 → 1545)
    start: int
    end: int


class UsherMovieMinutes(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    title: Title
    minutes: int = Field(ge=0, le=60)


class SaveUsherMoviesRequest(BaseModel):
    movies: list[UsherMovieMinutes] = Field(min_length=1, max_length=200)


class MovieDurationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    title: str
    minutes: int


class SaveMovieDurationRequest(BaseModel):
    title: Title
    # 입장부터 퇴장까지 실제 시간. None 이면 수정을 지우고 엑셀의 퇴장시간을 쓴다
    minutes: int | None = Field(ge=1, lt=24 * 60)
