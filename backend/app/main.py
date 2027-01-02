import asyncio
import os
from datetime import date
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import configure_mappers

from app.core.config import KST, now_kst, settings
from app.core.database import Base, SessionLocal, engine
from app.core.migrations import run_migrations
from app.core.redis import get_redis
from app.core.routers import api_router
from app.modules.auth.models import (
    AuditLog,          # noqa: F401 — create_all 이 인식하도록 임포트
    GenderEnum,
    PositionEnum,
    RefreshToken,      # noqa: F401
    StatusEnum,
    User,
)
from app.modules.accounting.models import Distributor  # noqa: F401 — create_all 인식
from app.modules.admin.models import DayoffSetting, MonthlyAudience, ShiftPreset  # noqa: F401 — create_all 인식
from app.modules.auth.services import hash_password
from app.modules.admin.services import purge_expired_users
from app.modules.workstatus.models import AttendanceEvent, AttendanceRoundingHistory  # noqa: F401 — create_all 인식
from app.modules.payroll.models import Payroll, PayrollBulkEmailLog, PayrollPayDate  # noqa: F401
from app.modules.branch.worker import run_branch_worker
from app.modules.notification.models import Notification, PushSubscription  # noqa: F401 — create_all 인식
from app.modules.chat.models import ChatMessage, ChatMessageEdit, ChatRoom, ChatRoomMember  # noqa: F401 — create_all 인식
from app.modules.chat.realtime import run_subscriber as run_chat_subscriber
from app.modules.chat.services import sync_global_members
from app.modules.concession.models import OrderLine, Product, ProductRecipe, ProductSale, PurchaseOrder, RecipeComponent, StockItem, StockMonth, StockReceipt, Vendor  # noqa: F401 — create_all 인식
from app.modules.contract.models import CompanySeal, LaborContract  # noqa: F401 — create_all 인식
from app.modules.contract.services import purge_contracts
from app.modules.files.models import SharedFile, SharedFolder  # noqa: F401 — create_all 인식
from app.modules.film.models import Film, FilmSettlement  # noqa: F401 — create_all 인식
from app.modules.handover.models import HandoverComment, HandoverNote, HandoverRead  # noqa: F401 — create_all 인식
from app.modules.lostfound.models import FoundItem, LostReport  # noqa: F401 — create_all 인식
from app.modules.printout.models import UsherMovie  # noqa: F401 — create_all 인식
from app.modules.schedule.services.reminder_services import REMINDER_HOUR, REMINDER_UNTIL_HOUR, send_shift_reminders
from app.modules.schedule.models.fixed_dayoff_models import FixedDayOffRequest  # noqa: F401
from app.modules.uniform.models import UniformReturn, UniformStock, UserUniform  # noqa: F401 — create_all 인식
from app.modules.community.models import Post, Comment, PostLike, CommentLike, CommentMention, NoticeConfirm, Poll, PollOption, PollVote, PostAttachment  # noqa: F401 — create_all 인식

configure_mappers()

app = FastAPI(
    title=settings.APP_NAME,
    docs_url="/docs" if not settings.IS_PRODUCTION else None,
    redoc_url="/redoc" if not settings.IS_PRODUCTION else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    Base.metadata.create_all(bind=engine)
    run_migrations(engine)

    # Redis 연결 검증
    redis = get_redis()
    await redis.ping()

    # 관리자 계정 초기화 (없는 경우에만)
    db = SessionLocal()
    try:
        admin = db.query(User).filter_by(username=settings.ADMIN_USERNAME).first()
        if not admin:
            db.add(User(
                username=settings.ADMIN_USERNAME,
                password=hash_password(settings.ADMIN_PASSWORD),
                birth_date=date(1998, 2, 4),
                name=settings.ADMIN_NAME,
                position=PositionEnum.admin,
                gender=GenderEnum.male,
                email=settings.ADMIN_EMAIL,
                phone="010-0000-0000",
                is_active=True,
                status=StatusEnum.approved,
            ))
        db.commit()
    finally:
        db.close()

    # 전체 채팅방 보장 + 멤버 동기화 (다중 워커 동시 실행 시 중복 생성은 무해하게 실패 처리)
    db = SessionLocal()
    try:
        sync_global_members(db)
    except Exception as e:
        db.rollback()
        print(f"[chat] 전체 채팅방 동기화 오류: {e}")
    finally:
        db.close()

    # 채팅 실시간 이벤트 구독 (워커마다 1개)
    asyncio.create_task(run_chat_subscriber())

    # 상대 지점이 보낸 알림 전달 (공용 DB 준비 포함)
    asyncio.create_task(run_branch_worker())

    # 보관 기간이 지난 회원 자동 정리 태스크 시작
    asyncio.create_task(_daily_purge_task())

    # 근무 전날 알림 태스크 시작
    asyncio.create_task(_shift_reminder_task())


async def _daily_purge_task():
    """매일 00:05 KST에 보관 기간이 지난 퇴사자와 거절된 신청자 삭제"""
    import asyncio
    from datetime import datetime, timedelta
    from app.core.config import KST
    while True:
        now = datetime.now(KST)
        # 다음 00:05 KST까지 대기
        next_run = now.replace(hour=0, minute=5, second=0, microsecond=0)
        if now >= next_run:
            next_run += timedelta(days=1)
        wait_seconds = (next_run - now).total_seconds()
        await asyncio.sleep(wait_seconds)
        db = SessionLocal()
        try:
            count = purge_expired_users(db)
            if count > 0:
                print(f"[purge] 보관 기간이 지난 회원 {count}명 삭제 완료")
            purge_contracts(db)
        except Exception as e:
            db.rollback()
            print(f"[purge] 하드 삭제 오류: {e}")
        finally:
            db.close()


async def _shift_reminder_task():
    """매일 20시 KST에 내일 근무하는 직원에게 알림"""
    from datetime import timedelta
    while True:
        now = now_kst()
        # 20시에 서버가 재시작 중이었어도 빠지지 않도록 시작할 때도 확인한다 (중복 발송은 안 됨)
        if REMINDER_HOUR <= now.hour < REMINDER_UNTIL_HOUR:
            db = SessionLocal()
            try:
                count = send_shift_reminders(db, now.date())
                if count > 0:
                    print(f"[reminder] 내일 근무 알림 {count}명 발송")
            except Exception as e:
                db.rollback()
                print(f"[reminder] 근무 알림 오류: {type(e).__name__}")
            finally:
                db.close()

        now = now_kst()
        next_run = now.replace(hour=REMINDER_HOUR, minute=0, second=0, microsecond=0)
        if now >= next_run:
            next_run += timedelta(days=1)
        await asyncio.sleep((next_run - now).total_seconds() + 1)


app.include_router(api_router, prefix="/api")

class PublicUploads(StaticFiles):
    """/uploads 정적 서빙. private/ 하위(자료실 등)는 인증 API 로만 내려받게 막는다."""

    async def get_response(self, path: str, scope):
        # 업로드 볼륨이 대소문자를 구분하지 않을 수 있어 소문자로 비교
        if Path(path).parts[:1] and Path(path).parts[0].lower() == "private":
            raise HTTPException(status_code=404)
        return await super().get_response(path, scope)


# ── 업로드 디렉토리 생성 + Static 마운트 ─────────────────────────────────
_upload_dir = Path(settings.UPLOAD_DIR)
(_upload_dir / "profiles").mkdir(parents=True, exist_ok=True)
(_upload_dir / "community").mkdir(parents=True, exist_ok=True)
(_upload_dir / "chat").mkdir(parents=True, exist_ok=True)
app.mount("/uploads", PublicUploads(directory=str(_upload_dir)), name="uploads")