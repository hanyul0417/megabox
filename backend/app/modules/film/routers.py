from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_admin
from app.modules.film import services
from app.modules.film.schemas import (
    FilmBulkDeleteRequest,
    FilmBulkUpdateRequest,
    FilmListResponse,
    FilmRequest,
    SettlementRequest,
)

# 모든 API 는 관리자 전용
router = APIRouter(dependencies=[Depends(require_admin)])


@router.get("", response_model=FilmListResponse, summary="영화 목록")
def list_films(db: Session = Depends(get_db)):
    return services.list_films(db)


@router.post("", status_code=status.HTTP_204_NO_CONTENT, summary="영화 추가")
def create_film(body: FilmRequest, db: Session = Depends(get_db)):
    services.create_film(db, body)


@router.patch("", status_code=status.HTTP_204_NO_CONTENT, summary="선택한 영화 한 번에 바꾸기")
def update_films(body: FilmBulkUpdateRequest, db: Session = Depends(get_db)):
    services.update_films(db, body)


@router.post("/delete", status_code=status.HTTP_204_NO_CONTENT, summary="선택한 영화 삭제")
def delete_films(body: FilmBulkDeleteRequest, db: Session = Depends(get_db)):
    services.delete_films(db, body.ids)


@router.put(
    "/{film_id}/settlements", status_code=status.HTTP_204_NO_CONTENT, summary="주정산 완료 표시"
)
def update_settlements(film_id: int, body: SettlementRequest, db: Session = Depends(get_db)):
    services.update_settlements(db, film_id, body)


@router.put("/{film_id}", status_code=status.HTTP_204_NO_CONTENT, summary="영화 수정")
def update_film(film_id: int, body: FilmRequest, db: Session = Depends(get_db)):
    services.update_film(db, film_id, body)


@router.delete("/{film_id}", status_code=status.HTTP_204_NO_CONTENT, summary="영화 삭제")
def delete_film(film_id: int, db: Session = Depends(get_db)):
    services.delete_film(db, film_id)
