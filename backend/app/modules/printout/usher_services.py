"""출력물 > 어셔 스케줄, 상영시간표, 타임테이블 (같은 엑셀을 쓴다)"""

import re
from datetime import date

from fastapi import UploadFile
from sqlalchemy.dialects.mysql import insert
from sqlalchemy.orm import Session

from app.core.excel import raise_row_errors, read_rows
from app.core.config import now_kst
from app.modules.printout.models import MovieDuration, UsherMovie
from app.modules.printout.schemas import UsherMovieMinutes, UsherShow

COLUMNS = {
    "play_date": ("상영일자",),
    "kind": ("상영종류",),
    "movie": ("영화명",),
    # 상영시간표 엑셀은 관람등급 열의 제목도 '영화명' 으로 나온다
    "rating": ("관람등급", "등급", "영화명(2)"),
    "hall": ("상영관",),
    "start": ("입장시간",),
    "end": ("퇴장시간",),
}
ADULT_RATINGS = ("청소년관람불가", "청불", "18세", "제한상영")
MAX_TITLE = 200


def _parse_date(text: str) -> date | None:
    try:
        return date.fromisoformat(text[:10])
    except ValueError:
        return None


def _parse_time(text: str) -> int | None:
    """'25:45' → 1545. 엑셀에서 다시 저장해 초가 붙은 '08:35:00' 도 읽는다"""
    match = re.fullmatch(r"(\d{1,2}):([0-5]\d)(?::\d{2})?", text)
    if not match or int(match[1]) > 30:
        return None
    return int(match[1]) * 60 + int(match[2])


def _short_hall(text: str) -> str:
    """'4관[LASER] 리클라이너' → '4관'"""
    match = re.match(r"\d+관", text)
    return match[0] if match else text.split("[")[0].strip() or text


def read_schedule(file: UploadFile) -> list[UsherShow]:
    shows, errors = [], []
    for number, row in read_rows(file, COLUMNS):
        play_date = _parse_date(row["play_date"])
        start, end = _parse_time(row["start"]), _parse_time(row["end"])
        movie = " ".join(row["movie"].split())
        rating = "".join(row["rating"].split())

        if play_date is None:
            errors.append(f"{number}행 상영일자")
        elif not movie or len(movie) > MAX_TITLE:
            errors.append(f"{number}행 영화명")
        elif not rating:
            errors.append(f"{number}행 관람등급")
        elif not row["hall"]:
            errors.append(f"{number}행 상영관")
        elif start is None:
            errors.append(f"{number}행 입장시간")
        elif end is None or end <= start:
            errors.append(f"{number}행 퇴장시간")
        else:
            shows.append(
                UsherShow(
                    play_date=play_date,
                    movie=movie,
                    kind=row["kind"],
                    rating=rating,
                    is_adult=any(name in rating for name in ADULT_RATINGS),
                    # 제목에는 더빙 표시가 없는 영화도 있어 상영종류를 함께 본다
                    is_dubbed="더빙" in row["kind"] or "(더빙)" in movie,
                    hall=_short_hall(row["hall"]),
                    start=start,
                    end=end,
                )
            )
    raise_row_errors(errors)
    return shows


def list_movies(db: Session) -> list[UsherMovie]:
    return db.query(UsherMovie).order_by(UsherMovie.title).all()


def save_movies(db: Session, movies: list[UsherMovieMinutes]) -> None:
    now = now_kst().replace(tzinfo=None)
    statement = insert(UsherMovie).values(
        [{"title": m.title, "minutes": m.minutes, "created_at": now} for m in movies]
    )
    db.execute(statement.on_duplicate_key_update(minutes=statement.inserted.minutes))
    db.commit()


def list_durations(db: Session) -> list[MovieDuration]:
    return db.query(MovieDuration).order_by(MovieDuration.title).all()


def save_duration(db: Session, title: str, minutes: int | None) -> None:
    if minutes is None:
        db.query(MovieDuration).filter_by(title=title).delete()
    else:
        now = now_kst().replace(tzinfo=None)
        statement = insert(MovieDuration).values(title=title, minutes=minutes, created_at=now)
        db.execute(statement.on_duplicate_key_update(minutes=statement.inserted.minutes))
    db.commit()
