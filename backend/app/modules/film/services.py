from datetime import date

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.modules.film.models import Film
from app.modules.film.schemas import HALL_COUNT, FilmListResponse, FilmRequest, FilmResponse


def list_films(db: Session) -> FilmListResponse:
    """개봉일이 늦은 영화부터. 미정은 맨 위"""
    films = [FilmResponse.model_validate(film) for film in db.query(Film)]
    films.sort(key=lambda film: (film.release_date or date.max, film.id), reverse=True)
    return FilmListResponse(hall_count=HALL_COUNT, films=films)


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


def create_film(db: Session, body: FilmRequest) -> None:
    _validate(body)
    db.add(Film(**body.model_dump()))
    db.commit()


def update_film(db: Session, film_id: int, body: FilmRequest) -> None:
    film = _get(db, film_id)
    _validate(body)
    for field, value in body.model_dump().items():
        setattr(film, field, value)
    db.commit()


def delete_film(db: Session, film_id: int) -> None:
    db.delete(_get(db, film_id))
    db.commit()
