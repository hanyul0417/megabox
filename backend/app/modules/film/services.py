from datetime import date

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.modules.film.models import Film
from app.modules.film.schemas import HALL_COUNT, FilmListResponse, FilmRequest, FilmResponse
from app.modules.printout.models import UsherMovie
from app.modules.printout.schemas import UsherMovieMinutes
from app.modules.printout.usher_services import save_movies


def list_films(db: Session) -> FilmListResponse:
    """개봉일이 늦은 영화부터. 미정은 맨 위"""
    minutes = {movie.title: movie.minutes for movie in db.query(UsherMovie)}
    films = [FilmResponse.model_validate(film) for film in db.query(Film)]
    for film in films:
        film.minus_minutes = minutes.get(film.title)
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


def _save(db: Session, film: Film, body: FilmRequest) -> None:
    _validate(body)
    is_same_title = film.title == body.title
    for field, value in body.model_dump(exclude={"minus_minutes"}).items():
        setattr(film, field, value)
    db.add(film)
    if body.minus_minutes is not None:
        # 영화와 함께 커밋된다
        save_movies(db, [UsherMovieMinutes(title=body.title, minutes=body.minus_minutes)])
        return
    if is_same_title:
        # 적혀 있던 시간을 지운 경우
        db.query(UsherMovie).filter(UsherMovie.title == body.title).delete()
    db.commit()


def create_film(db: Session, body: FilmRequest) -> None:
    _save(db, Film(), body)


def update_film(db: Session, film_id: int, body: FilmRequest) -> None:
    _save(db, _get(db, film_id), body)


def delete_film(db: Session, film_id: int) -> None:
    """마이너스 시간은 다시 상영할 때 쓰도록 남겨 둔다"""
    db.delete(_get(db, film_id))
    db.commit()
