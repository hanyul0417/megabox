"""메가박스 공식 사이트에서 지점 상영시간표를 가져온다.

- 사이트가 쓰는 schedulePage.do (POST, JSON) 를 그대로 호출한다.
- 좌석 수가 계속 바뀌므로 Redis 에 짧게(5분) 캐시하고,
  메가박스 조회가 실패하면 하루 동안 보관한 마지막 결과를 대신 보여준다.
"""
import html
import json
import logging
import re
from typing import Any, Optional

import httpx
from fastapi import HTTPException

from app.core.config import now_kst, settings
from app.core.redis import get_redis
from app.modules.showtime.schemas import ShowItem, ShowtimeDate, ShowtimeResponse

logger = logging.getLogger(__name__)

SCHEDULE_URL = "https://www.megabox.co.kr/on/oh/ohc/Brch/schedulePage.do"
POSTER_BASE = "https://img.megabox.co.kr"

# 지점명 → 메가박스 지점 번호 (settings.MEGABOX_BRCH_NO 로 덮어쓸 수 있음)
BRANCH_NO_BY_STORE = {
    "안산중앙": "4253",
    "진천": "3651",
}

CACHE_TTL = 300  # 5분
STALE_TTL = 60 * 60 * 24  # 실패 대비 보관용 1일
DATE_RE = re.compile(r"^\d{8}$")


def branch_no() -> str:
    no = settings.MEGABOX_BRCH_NO or BRANCH_NO_BY_STORE.get(settings.STORE_NAME)
    if not no:
        raise HTTPException(503, "이 지점의 메가박스 지점 번호가 설정되지 않았습니다.")
    return no


def _text(value: Any) -> str:
    return html.unescape(str(value)).strip() if value is not None else ""


def _int(value: Any, default: int = 0) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


async def _post(payload: dict) -> dict:
    async with httpx.AsyncClient(timeout=10, follow_redirects=True) as client:
        res = await client.post(
            SCHEDULE_URL,
            json=payload,
            headers={
                "Accept": "application/json",
                "User-Agent": "Mozilla/5.0",
                "Referer": "https://www.megabox.co.kr/theater/time",
            },
        )
        res.raise_for_status()
        data = res.json()
    mega = data.get("megaMap")
    if not isinstance(mega, dict):
        raise ValueError(f"unexpected response: {str(data)[:200]}")
    return mega


def _to_show(row: dict) -> ShowItem:
    poster = row.get("moviePosterImg")
    return ShowItem(
        schedule_no=_text(row.get("playSchdlNo")),
        movie_no=_text(row.get("rpstMovieNo") or row.get("movieNo")),
        movie_name=_text(row.get("rpstMovieNm") or row.get("movieNm")),
        rating=_text(row.get("admisClassCdNm")),
        rating_code=_text(row.get("admisClassCd")),
        play_kind=_text(row.get("playKindNm")),
        screen_no=_text(row.get("theabNo")),
        screen_name=_text(row.get("theabExpoNm")),
        seq=_int(row.get("seq")),
        start=_text(row.get("playStartTime")),
        end=_text(row.get("playEndTime")),
        runtime=_int(row.get("moviePlayTime"), 0) or None,
        rest_seats=_int(row.get("restSeatCnt")),
        total_seats=_int(row.get("totSeatCnt")),
        bookable=row.get("bokdAbleAt") == "Y",
        poster_url=f"{POSTER_BASE}{poster}" if poster else None,
    )


def _to_dates(rows: list[dict]) -> list[ShowtimeDate]:
    return [
        ShowtimeDate(
            date=_text(d.get("playDe")),
            label=_text(d.get("dowKorNm")),
            is_weekend=d.get("scrdtDivCd") == "WKEND",
            holiday_name=_text(d.get("hldyDivNm")) or None,
            has_schedule=d.get("formAt") == "Y",
        )
        for d in rows
        if d.get("playDe")
    ]


async def _fetch(brch: str, play_date: Optional[str]) -> ShowtimeResponse:
    # firstAt=Y 는 날짜 목록 + 지점 정보 + 오늘 시간표, firstAt=N 은 지정한 날짜 시간표만 준다
    first = await _post({"masterType": "brch", "brchNo": brch, "brchNo1": brch, "firstAt": "Y"})
    dates = _to_dates(first.get("movieFormDeList") or [])
    branch_name = _text((first.get("brchInfo") or {}).get("brchNm")) or settings.STORE_NAME
    default_date = _text(first.get("playDe"))

    target = play_date or default_date
    if target == default_date:
        rows = first.get("movieFormList") or []
    else:
        detail = await _post(
            {"masterType": "brch", "brchNo": brch, "brchNo1": brch, "firstAt": "N", "playDe": target}
        )
        rows = detail.get("movieFormList") or []

    shows = sorted(
        (_to_show(r) for r in rows if r.get("playDe", target) == target),
        key=lambda s: (s.screen_no, s.start),
    )
    return ShowtimeResponse(
        branch_no=brch,
        branch_name=branch_name,
        play_date=target,
        dates=dates,
        shows=shows,
        fetched_at=now_kst().isoformat(timespec="seconds"),
    )


async def get_showtimes(play_date: Optional[str]) -> ShowtimeResponse:
    if play_date and not DATE_RE.match(play_date):
        raise HTTPException(400, "날짜 형식은 YYYYMMDD 입니다.")
    brch = branch_no()
    day_key = play_date or now_kst().strftime("%Y%m%d")
    cache_key = f"showtime:{brch}:{day_key}"
    stale_key = f"showtime:stale:{brch}:{day_key}"
    redis = get_redis()

    try:
        cached = await redis.get(cache_key)
        if cached:
            return ShowtimeResponse.model_validate_json(cached)
    except Exception:  # Redis 장애 시에도 조회는 되게
        logger.warning("showtime cache read failed", exc_info=True)

    try:
        result = await _fetch(brch, play_date)
    except (httpx.HTTPError, ValueError, json.JSONDecodeError):
        logger.warning("megabox schedule fetch failed (brch=%s, date=%s)", brch, day_key, exc_info=True)
        try:
            stale = await redis.get(stale_key)
        except Exception:
            stale = None
        if stale:
            return ShowtimeResponse.model_validate_json(stale).model_copy(update={"is_stale": True})
        raise HTTPException(502, "메가박스 상영시간표를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.")

    try:
        payload = result.model_dump_json()
        await redis.set(cache_key, payload, ex=CACHE_TTL)
        await redis.set(stale_key, payload, ex=STALE_TTL)
    except Exception:
        logger.warning("showtime cache write failed", exc_info=True)
    return result
