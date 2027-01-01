from fastapi import APIRouter, Depends, File, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_admin
from app.modules.printout import usher_services
from app.modules.printout.schemas import (
    MovieDurationResponse,
    SaveMovieDurationRequest,
    SaveUsherMoviesRequest,
    UsherMovieMinutes,
    UsherShow,
)

# 모든 API 는 관리자 전용
router = APIRouter(dependencies=[Depends(require_admin)])


@router.post("/usher/upload", response_model=list[UsherShow], summary="어셔 스케줄 엑셀 읽기")
def upload_usher_schedule(file: UploadFile = File(...)):
    """파일을 읽어 돌려주기만 하고 저장하지 않는다"""
    return usher_services.read_schedule(file)


@router.get("/usher/movies", response_model=list[UsherMovieMinutes], summary="영화별 마이너스 시간")
def list_usher_movies(db: Session = Depends(get_db)):
    return usher_services.list_movies(db)


@router.put(
    "/usher/movies", status_code=status.HTTP_204_NO_CONTENT, summary="영화별 마이너스 시간 저장"
)
def save_usher_movies(body: SaveUsherMoviesRequest, db: Session = Depends(get_db)):
    usher_services.save_movies(db, body.movies)


@router.get(
    "/durations", response_model=list[MovieDurationResponse], summary="종료시간을 수정한 영화"
)
def list_durations(db: Session = Depends(get_db)):
    return usher_services.list_durations(db)


@router.put(
    "/durations", status_code=status.HTTP_204_NO_CONTENT, summary="영화 종료시간 수정 (상영시간)"
)
def save_duration(body: SaveMovieDurationRequest, db: Session = Depends(get_db)):
    usher_services.save_duration(db, body.title, body.minutes)
