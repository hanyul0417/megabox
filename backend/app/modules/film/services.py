from datetime import date, timedelta

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.config import now_kst
from app.modules.accounting.models import Distributor
from app.modules.film.models import Film, FilmSettlement
from app.modules.film.schemas import (
    HALL_COUNT,
    FilmBulkUpdateRequest,
    FilmListResponse,
    FilmRequest,
    FilmResponse,
    SettlementRequest,
    SettlementWeek,
)

WEEK = timedelta(days=7)
# 재개봉처럼 개봉일이 오래된 영화가 수십 주씩 밀린 것으로 나오지 않게 한다
MAX_BEFORE_CREATED = timedelta(days=28)


def _week_start(day: date, week_day: int) -> date:
    """그 날이 들어 있는 주의 첫날"""
    return day - timedelta(days=(day.weekday() - week_day) % 7)


def _align(saved: date, week_day: int) -> date:
    """시작 요일을 바꾸기 전에 저장한 주를 가장 가까운 주로 옮긴다"""
    return _week_start(saved + timedelta(days=3), week_day)


def _get_week_day(film: Film, weekly_days: dict[str, int]) -> int | None:
    """주정산 시작 요일. 월정산이면 None"""
    if film.settlement == "weekly":
        return film.settlement_day
    return weekly_days.get(film.distributor.lower()) if film.settlement == "" else None


def _get_weekly_days(distributors: list[Distributor]) -> dict[str, int]:
    return {
        each.name.lower(): each.settlement_day
        for each in distributors
        if each.settlement == "weekly"
    }


def _settlement_weeks(
    film: Film, saved: set[date], week_day: int, today: date
) -> list[SettlementWeek]:
    """개봉한 주부터 마지막 상영 주까지, 이미 끝난 주만"""
    done = {_align(week, week_day) for week in saved}
    weeks = set(done)
    if film.release_date is not None:
        first_day = max(film.release_date, film.created_at.date() - MAX_BEFORE_CREATED)
        week = _week_start(first_day, week_day)
        last = min(_week_start(today, week_day) - WEEK, film.ended_on or date.max)
        while week <= last:
            weeks.add(week)
            week += WEEK
    return [SettlementWeek(start=week, done=week in done) for week in sorted(weeks)]


def list_films(db: Session) -> FilmListResponse:
    """개봉일이 빠른 영화부터. 미정은 맨 뒤"""
    distributors = db.query(Distributor).order_by(Distributor.name).all()
    weekly_days = _get_weekly_days(distributors)
    saved: dict[int, set[date]] = {}
    for film_id, week_start in db.query(FilmSettlement.film_id, FilmSettlement.week_start):
        saved.setdefault(film_id, set()).add(week_start)

    today = now_kst().date()
    films = []
    for film in db.query(Film):
        response = FilmResponse.model_validate(film)
        week_day = _get_week_day(film, weekly_days)
        if week_day is not None:
            response.is_weekly = True
            response.week_day = week_day
            response.weeks = _settlement_weeks(film, saved.get(film.id, set()), week_day, today)
        films.append(response)
    films.sort(key=lambda film: (film.release_date or date.max, film.id))
    return FilmListResponse(hall_count=HALL_COUNT, films=films, distributors=distributors)


def _get(db: Session, film_id: int) -> Film:
    film = db.get(Film, film_id)
    if film is None:
        raise HTTPException(404, "영화를 찾을 수 없습니다.")
    return film


def _validate(body: FilmRequest) -> None:
    if body.running_seconds and body.ending_seconds and body.ending_seconds > body.running_seconds:
        raise HTTPException(400, "종료시간은 총시간보다 길 수 없습니다.")
    if body.kdm_start and body.kdm_end and body.kdm_end <= body.kdm_start:
        raise HTTPException(400, "KDM 만료는 시작보다 늦어야 합니다.")


def _registered_name(db: Session, name: str) -> str:
    """대소문자만 다르면 등록된 배급사 이름으로 맞춘다"""
    for (registered,) in db.query(Distributor.name):
        if registered.lower() == name.lower():
            return registered
    return name


def create_film(db: Session, body: FilmRequest) -> None:
    _validate(body)
    body.distributor = _registered_name(db, body.distributor)
    db.add(Film(**body.model_dump()))
    db.commit()


def update_film(db: Session, film_id: int, body: FilmRequest) -> None:
    film = _get(db, film_id)
    _validate(body)
    # 새로고침하지 않은 예전 화면은 배급사와 정산 방식을 보내지 않으므로 보낸 것만 바꾼다
    changes = body.model_dump(exclude_unset=True)
    if "distributor" in changes:
        changes["distributor"] = _registered_name(db, changes["distributor"])
    for field, value in changes.items():
        setattr(film, field, value)
    db.commit()


def update_films(db: Session, body: FilmBulkUpdateRequest) -> None:
    """체크한 영화를 한 번에 바꾼다. 하나라도 잘못되면 아무것도 바꾸지 않는다"""
    changes = body.model_dump(exclude_unset=True, exclude={"ids"})
    if "distributor" in changes:
        changes["distributor"] = _registered_name(db, changes["distributor"])
    ended_on = changes.get("ended_on")
    if ended_on and ended_on > now_kst().date():
        raise HTTPException(400, "마지막 상영일은 오늘보다 늦을 수 없습니다.")
    for film in db.query(Film).filter(Film.id.in_(body.ids)).all():
        if ended_on and film.release_date and ended_on < film.release_date:
            db.rollback()
            raise HTTPException(400, f"'{film.title}'의 개봉일이 마지막 상영일보다 늦습니다.")
        for field, value in changes.items():
            setattr(film, field, value)
    db.commit()


def update_settlements(db: Session, film_id: int, body: SettlementRequest) -> None:
    film = _get(db, film_id)
    week_day = _get_week_day(film, _get_weekly_days(db.query(Distributor).all()))
    if week_day is None:
        raise HTTPException(400, "주정산 영화가 아닙니다.")
    weeks = {_align(week, week_day) for week in body.weeks}
    saved = {
        row: _align(row.week_start, week_day)
        for row in db.query(FilmSettlement).filter(FilmSettlement.film_id == film_id)
    }
    if body.done:
        db.add_all(
            FilmSettlement(film_id=film_id, week_start=week) for week in weeks - set(saved.values())
        )
    else:
        for row, week in saved.items():
            if week in weeks:
                db.delete(row)
    db.commit()


def delete_films(db: Session, ids: list[int]) -> None:
    db.query(FilmSettlement).filter(FilmSettlement.film_id.in_(ids)).delete(
        synchronize_session=False
    )
    db.query(Film).filter(Film.id.in_(ids)).delete(synchronize_session=False)
    db.commit()


def delete_film(db: Session, film_id: int) -> None:
    _get(db, film_id)
    delete_films(db, [film_id])
