"""채팅 실시간 전달 (WebSocket + Redis Pub/Sub)

운영 환경은 gunicorn 다중 워커이므로, 한 워커에서 발생한 이벤트를
Redis 채널로 발행하고 모든 워커가 구독해 자기 워커에 붙은 소켓으로 전달한다.

이벤트 형식: {"type": "...", "_targets": [user_id, ...], ...payload}
"""
from __future__ import annotations

import asyncio
import json
import logging
from collections import defaultdict
from typing import Any, Iterable, Optional

import redis as sync_redis
from fastapi import WebSocket

from app.core.config import settings
from app.core.redis import get_redis

logger = logging.getLogger(__name__)

CHANNEL = "chat:events"
VIEWING_TTL_SECONDS = 75  # 클라이언트 ping(30초)보다 넉넉하게


def viewing_key(user_id: int) -> str:
    """chat:viewing:{user_id} → 현재 보고 있는 room_id (푸시 알림 억제용)"""
    return f"chat:viewing:{user_id}"


# ── 동기 Redis (sync 라우터의 threadpool에서 publish 용) ────────────────────
_sync_client: Optional[sync_redis.Redis] = None


def _get_sync_redis() -> sync_redis.Redis:
    global _sync_client
    if _sync_client is None:
        _sync_client = sync_redis.Redis.from_url(
            settings.REDIS_URL, encoding="utf-8", decode_responses=True
        )
    return _sync_client


def publish(event_type: str, targets: Iterable[int], **payload: Any) -> None:
    """이벤트 발행 — 실패해도 API 응답은 막지 않는다 (클라이언트는 재조회로 복구)."""
    target_list = sorted({int(t) for t in targets})
    if not target_list:
        return
    data = {"type": event_type, "_targets": target_list, **payload}
    try:
        _get_sync_redis().publish(CHANNEL, json.dumps(data, default=str, ensure_ascii=False))
    except Exception:
        logger.exception("채팅 이벤트 발행 실패 (type=%s)", event_type)


def get_viewing_rooms(user_ids: list[int]) -> dict[int, Optional[str]]:
    """각 유저가 현재 보고 있는 room_id (없으면 None)"""
    if not user_ids:
        return {}
    try:
        values = _get_sync_redis().mget([viewing_key(u) for u in user_ids])
    except Exception:
        logger.exception("채팅 viewing 조회 실패")
        return {u: None for u in user_ids}
    return dict(zip(user_ids, values))


# ── 워커 로컬 연결 관리 ────────────────────────────────────────────────────
class ConnectionManager:
    def __init__(self) -> None:
        self._conns: dict[int, set[WebSocket]] = defaultdict(set)

    def add(self, user_id: int, ws: WebSocket) -> None:
        self._conns[user_id].add(ws)

    def remove(self, user_id: int, ws: WebSocket) -> int:
        """제거 후 남은 연결 수 반환"""
        conns = self._conns.get(user_id)
        if not conns:
            return 0
        conns.discard(ws)
        if not conns:
            self._conns.pop(user_id, None)
            return 0
        return len(conns)

    async def send_to(self, user_ids: Iterable[int], message: str) -> None:
        for uid in user_ids:
            for ws in list(self._conns.get(uid, ())):
                try:
                    await ws.send_text(message)
                except Exception:
                    # 끊어진 소켓은 receive 루프에서 정리된다
                    pass


manager = ConnectionManager()


async def run_subscriber() -> None:
    """앱 수명 동안 Redis 채널을 구독해 로컬 소켓으로 전달 (연결 끊기면 재시도)"""
    while True:
        pubsub = None
        try:
            pubsub = get_redis().pubsub()
            await pubsub.subscribe(CHANNEL)
            async for raw in pubsub.listen():
                if raw.get("type") != "message":
                    continue
                try:
                    data = json.loads(raw["data"])
                except (TypeError, ValueError):
                    continue
                targets = data.pop("_targets", [])
                await manager.send_to(targets, json.dumps(data, ensure_ascii=False))
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("채팅 구독 오류 — 2초 후 재연결")
            await asyncio.sleep(2)
        finally:
            if pubsub is not None:
                try:
                    await pubsub.aclose()
                except Exception:
                    pass
