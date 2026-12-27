from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_admin
from app.modules.film import services
from app.modules.film.schemas import FilmListResponse, FilmRequest

# 모든 API 는 관리자 전용
router = APIRouter(dependencies=[Depends(require_admin)])


@router.get("", response_model=FilmListResponse, summary="영화 목록")
def list_films(db: Session = Depends(get_db)):
    return services.list_films(db)


@router.post("", status_code=status.HTTP_204_NO_CONTENT, summary="영화 추가")
def create_film(body: FilmRequest, db: Session = Depends(get_db)):
    services.create_film(db, body)


@router.put("/{film_id}", status_code=status.HTTP_204_NO_CONTENT, summary="영화 수정")
def update_film(film_id: int, body: FilmRequest, db: Session = Depends(get_db)):
    services.update_film(db, film_id, body)


@router.delete("/{film_id}", status_code=status.HTTP_204_NO_CONTENT, summary="영화 삭제")
def delete_film(film_id: int, db: Session = Depends(get_db)):
    services.delete_film(db, film_id)
