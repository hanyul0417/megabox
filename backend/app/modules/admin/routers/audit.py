"""변경 이력 — audit_logs 에 쌓인 직원·계약 관련 작업 조회"""

from datetime import date, datetime
from typing import Any

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session, aliased

from app.core.database import get_db
from app.core.security import get_current_admin
from app.modules.auth.models import AuditLog, User

router = APIRouter()

# 로그인·로그아웃 기록은 변경이 아니므로 보여주지 않는다
EVENT_TYPES = (
    "USER_REGISTERED",
    "USER_APPROVED",
    "USER_REJECTED",
    "USER_SUSPENDED",
    "USER_UNSUSPENDED",
    "ADMIN_USER_CREATED",
    "ADMIN_USER_UPDATED",
    "ADMIN_USER_AVATAR_UPDATED",
    "ADMIN_USER_AVATAR_DELETED",
    "ADMIN_USER_SOFT_DELETED",
    "ADMIN_USER_RESTORED",
    "ADMIN_USER_PURGED",
    "ADMIN_WAGE_BULK_UPDATED",
    "PASSWORD_CHANGED",
    "CONTRACT_DELETED",
)


class AuditLogResponse(BaseModel):
    id: int
    event_type: str
    actor_name: str | None  # 본인이 신청했거나 계정이 완전히 삭제되면 None
    target_name: str | None
    details: dict[str, Any] | None
    created_at: datetime


@router.get("/audit-logs", response_model=list[AuditLogResponse], summary="월별 변경 이력")
def list_audit_logs(
    year: int = Query(..., ge=2000, le=2100),
    month: int = Query(..., ge=1, le=12),
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    actor, target = aliased(User), aliased(User)
    rows = (
        db.query(AuditLog, actor.name, target.name)
        .outerjoin(actor, AuditLog.actor_id == actor.id)
        .outerjoin(target, AuditLog.target_user_id == target.id)
        .filter(
            AuditLog.event_type.in_(EVENT_TYPES),
            AuditLog.created_at >= date(year, month, 1),
            AuditLog.created_at < date(year + month // 12, month % 12 + 1, 1),
        )
        .order_by(AuditLog.id.desc())
    )
    return [
        {
            "id": log.id,
            "event_type": log.event_type,
            "actor_name": actor_name,
            "target_name": target_name,
            "details": log.details,
            "created_at": log.created_at,
        }
        for log, actor_name, target_name in rows
    ]
