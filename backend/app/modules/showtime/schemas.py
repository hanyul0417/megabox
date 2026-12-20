"""메가박스 상영시간표 응답 스키마"""
from typing import Optional

from pydantic import BaseModel


class ShowtimeDate(BaseModel):
    date: str  # YYYYMMDD
    label: str  # "오늘", "내일", "화" ...
    is_weekend: bool
    holiday_name: Optional[str] = None
    has_schedule: bool


class ShowItem(BaseModel):
    schedule_no: str
    movie_no: str
    movie_name: str
    rating: str  # "12세이상관람가"
    rating_code: str  # AD01 ~ AD04
    play_kind: str  # "2D(자막)"
    screen_no: str  # "01"
    screen_name: str  # "1관[LASER] 리클라이너"
    seq: int  # 회차
    start: str  # "HH:MM" (자정 이후는 24:00 이상)
    end: str
    runtime: Optional[int] = None  # 분
    rest_seats: int
    total_seats: int
    bookable: bool
    poster_url: Optional[str] = None


class ShowtimeResponse(BaseModel):
    branch_no: str
    branch_name: str
    play_date: str  # YYYYMMDD
    dates: list[ShowtimeDate]
    shows: list[ShowItem]
    fetched_at: str  # ISO (KST)
    is_stale: bool = False  # 메가박스 조회 실패로 이전 데이터를 보여주는 중
