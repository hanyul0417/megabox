"""메가박스 상영시간표 (커뮤니티 > 상영시간표 탭)"""
from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.core.security import get_current_user
from app.modules.showtime import services
from app.modules.showtime.schemas import ShowtimeResponse

router = APIRouter()


@router.get("", response_model=ShowtimeResponse, summary="지점 상영시간표 조회")
async def get_showtimes(
    date: Optional[str] = Query(None, description="상영일 YYYYMMDD (생략 시 오늘)"),
    _user=Depends(get_current_user),
):
    return await services.get_showtimes(date)
