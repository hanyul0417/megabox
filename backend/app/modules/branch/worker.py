"""상대 지점이 보낸 알림을 주기적으로 확인해 전달한다"""
import asyncio
import logging

from app.core.database import SessionLocal
from app.core.shared_database import SharedSessionLocal, init_shared_db
from app.modules.branch import models  # noqa: F401 — 공용 DB 테이블 생성에 필요
from app.modules.branch.services import deliver_notices, sync_members

logger = logging.getLogger(__name__)

INTERVAL_SECONDS = 5
RETRY_SECONDS = 60
# 관리자 명단은 자주 바뀌지 않으므로 1분에 한 번만 맞춘다
SYNC_EVERY = 12


def _run(sync: bool) -> None:
    with SessionLocal() as db, SharedSessionLocal() as sdb:
        if sync:
            sync_members(db, sdb)
        deliver_notices(db, sdb)


async def run_branch_worker() -> None:
    """공용 DB 에 문제가 있어도 지점 서버의 다른 기능은 멈추지 않는다"""
    ready = False
    count = 0
    while True:
        try:
            if not ready:
                await asyncio.to_thread(init_shared_db)
                ready = True
            await asyncio.to_thread(_run, count % SYNC_EVERY == 0)
            count += 1
            await asyncio.sleep(INTERVAL_SECONDS)
        except Exception:
            logger.exception("지점 알림 전달 오류")
            await asyncio.sleep(RETRY_SECONDS)
