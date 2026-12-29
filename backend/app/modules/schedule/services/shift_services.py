from __future__ import annotations

from typing import List

from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload

from app.modules.auth.models import PositionEnum, StatusEnum, User
from app.modules.notification.services import create_bulk_notifications
from app.modules.schedule.models.dayoff_models import RequestStatusEnum
from app.modules.schedule.models.schedule_models import Schedule
from app.modules.schedule.models.shift_models import ShiftChangeTypeEnum, ShiftRequest
from app.modules.schedule.schemas.shift_schemas import (
    ShiftDecision,
    ShiftRequestCreate,
    ShiftRequestResponse,
)
from app.modules.schedule.services.schedule_services import find_conflicting_schedule
from app.utils.permission_utils import is_admin


def _fmt_time(t) -> str:
    if t is None:
        return ""
    return t.strftime("%H:%M")


def _build_shift_response(req: ShiftRequest) -> ShiftRequestResponse:
    req_sched = req.requester_schedule
    tgt_sched = req.target_schedule
    return ShiftRequestResponse(
        id=req.id,
        type=req.type,
        requester_id=req.requester_id,
        requester_name=req.requester.name if req.requester else "",
        requester_schedule_id=req.requester_schedule_id,
        requester_work_date=req_sched.work_date if req_sched else None,
        requester_start_time=_fmt_time(req_sched.start_time) if req_sched else None,
        requester_end_time=_fmt_time(req_sched.end_time) if req_sched else None,
        target_user_id=req.target_user_id,
        target_user_name=req.target_user.name if req.target_user else "",
        target_schedule_id=req.target_schedule_id,
        target_work_date=tgt_sched.work_date if tgt_sched else None,
        target_start_time=_fmt_time(tgt_sched.start_time) if tgt_sched else None,
        target_end_time=_fmt_time(tgt_sched.end_time) if tgt_sched else None,
        status=req.status,
        note=req.note,
        reject_reason=req.reject_reason,
        created_at=req.created_at,
    )


def _load_shift(db: Session, shift_id: int) -> ShiftRequest:
    req = (
        db.query(ShiftRequest)
        .options(
            joinedload(ShiftRequest.requester),
            joinedload(ShiftRequest.target_user),
            joinedload(ShiftRequest.requester_schedule).joinedload(Schedule.user),
            joinedload(ShiftRequest.target_schedule).joinedload(Schedule.user),
        )
        .filter(ShiftRequest.id == shift_id)
        .first()
    )
    if req is None:
        raise HTTPException(404, "존재하지 않는 근무교대 신청입니다.")
    return req


def _type_label(req: ShiftRequest) -> str:
    return "근무교대" if req.type == ShiftChangeTypeEnum.exchange else "대타"


def _describe(req: ShiftRequest) -> str:
    """알림에 쓰는 요약. 승인하면 스케줄의 직원이 바뀌므로 신청 당시의 이름을 쓴다."""

    def slot(name: str, schedule: Schedule | None) -> str:
        if schedule is None:
            return f"{name}님 근무"
        day = schedule.work_date
        times = f"{_fmt_time(schedule.start_time)}~{_fmt_time(schedule.end_time)}"
        return f"{name}님 {day.month}월 {day.day}일 {times}"

    mine = slot(req.requester.name, req.requester_schedule)
    if req.type == ShiftChangeTypeEnum.exchange:
        return f"{mine} ↔ {slot(req.target_user.name, req.target_schedule)}"
    return f"{mine} → {req.target_user.name}님"


def _notify_decision(db: Session, req: ShiftRequest, result: str, body: str) -> None:
    create_bulk_notifications(
        db,
        recipient_ids=[req.requester_id, req.target_user_id],
        title=f"{_type_label(req)} {result}",
        body=body[:500],
        link="/apply/shift",
    )


def create_shift_request(
    db: Session,
    user: User,
    data: ShiftRequestCreate,
) -> ShiftRequestResponse:
    """근무교대 / 대타 신청"""

    # 본인에게 근무교대 신청 불가
    if data.target_user_id == user.id:
        raise HTTPException(
            400,
            detail={
                "code": "SELF_SHIFT_NOT_ALLOWED",
                "message": "본인에게 근무교대를 신청할 수 없습니다.",
            },
        )

    # 신청자 스케줄 검증
    req_schedule = (
        db.query(Schedule)
        .options(joinedload(Schedule.user))
        .filter(Schedule.id == data.requester_schedule_id)
        .first()
    )
    if req_schedule is None:
        raise HTTPException(404, "신청자 근무 슬롯을 찾을 수 없습니다.")
    if req_schedule.user_id != user.id:
        raise HTTPException(403, "자신의 근무 슬롯만 교대 신청할 수 있습니다.")

    # EXCHANGE: 상대방 스케줄 검증
    if data.type == ShiftChangeTypeEnum.exchange:
        if data.target_schedule_id is None:
            raise HTTPException(400, "근무교대(EXCHANGE)는 상대방 근무 슬롯이 필요합니다.")
        tgt_schedule = (
            db.query(Schedule)
            .filter(Schedule.id == data.target_schedule_id)
            .first()
        )
        if tgt_schedule is None:
            raise HTTPException(404, "상대방 근무 슬롯을 찾을 수 없습니다.")
        if tgt_schedule.user_id != data.target_user_id:
            raise HTTPException(400, "상대방 근무 슬롯이 선택한 직원의 것이 아닙니다.")

    # 대상 직원 존재 확인
    target_user = db.query(User).filter(User.id == data.target_user_id).first()
    if target_user is None:
        raise HTTPException(404, "대상 직원을 찾을 수 없습니다.")

    shift_req = ShiftRequest(
        type=data.type,
        requester_id=user.id,
        requester_schedule_id=data.requester_schedule_id,
        target_user_id=data.target_user_id,
        target_schedule_id=data.target_schedule_id,
        status=RequestStatusEnum.pending,
        note=data.note,
    )
    db.add(shift_req)
    db.flush()

    # 상대방과 관리자에게 알림
    label, summary = _type_label(shift_req), _describe(shift_req)
    create_bulk_notifications(
        db,
        recipient_ids=[data.target_user_id],
        title=f"{label} 요청",
        body=f"{user.name}님이 {label}를 요청했습니다. {summary}",
        link="/apply/shift",
    )
    admin_ids = [
        u.id for u in db.query(User.id).filter(
            User.position == PositionEnum.admin,
            User.is_active == True,  # noqa: E712
            User.status == StatusEnum.approved,
            User.id != data.target_user_id,
        ).all()
    ]
    create_bulk_notifications(
        db,
        recipient_ids=admin_ids,
        title=f"{label} 신청",
        body=f"{user.name}님이 {label}를 신청했습니다. {summary}",
        link="/admin/cs/approvals/requests",
    )

    db.commit()
    db.refresh(shift_req)
    return _build_shift_response(_load_shift(db, shift_req.id))


def get_my_shift_requests(db: Session, user: User) -> List[ShiftRequestResponse]:
    rows = (
        db.query(ShiftRequest)
        .options(
            joinedload(ShiftRequest.requester),
            joinedload(ShiftRequest.target_user),
            joinedload(ShiftRequest.requester_schedule).joinedload(Schedule.user),
            joinedload(ShiftRequest.target_schedule).joinedload(Schedule.user),
        )
        .filter(
            (ShiftRequest.requester_id == user.id)
            | (ShiftRequest.target_user_id == user.id)
        )
        .order_by(ShiftRequest.created_at.desc())
        .all()
    )
    return [_build_shift_response(r) for r in rows]


def get_all_shift_requests_for_users(db: Session) -> List[ShiftRequestResponse]:
    rows = (
        db.query(ShiftRequest)
        .options(
            joinedload(ShiftRequest.requester),
            joinedload(ShiftRequest.target_user),
            joinedload(ShiftRequest.requester_schedule).joinedload(Schedule.user),
            joinedload(ShiftRequest.target_schedule).joinedload(Schedule.user),
        )
        .order_by(ShiftRequest.created_at.desc())
        .all()
    )
    return [_build_shift_response(r) for r in rows]


def get_all_shift_requests(db: Session, user: User) -> List[ShiftRequestResponse]:
    if not is_admin(user):
        raise HTTPException(403, "관리자만 전체 근무교대 신청 목록을 조회할 수 있습니다.")
    rows = (
        db.query(ShiftRequest)
        .options(
            joinedload(ShiftRequest.requester),
            joinedload(ShiftRequest.target_user),
            joinedload(ShiftRequest.requester_schedule).joinedload(Schedule.user),
            joinedload(ShiftRequest.target_schedule).joinedload(Schedule.user),
        )
        .order_by(ShiftRequest.created_at.desc())
        .all()
    )
    return [_build_shift_response(r) for r in rows]


def approve_shift_request(
    db: Session, shift_id: int, admin_user: User
) -> ShiftRequestResponse:
    """
    승인 시 스케줄 자동 변경:
    - EXCHANGE: 두 스케줄의 user_id 교환
    - SUBSTITUTE: 신청자 스케줄의 user_id → 대타 직원 ID로 변경
    """
    if not is_admin(admin_user):
        raise HTTPException(403, "관리자만 근무교대를 승인할 수 있습니다.")

    req = _load_shift(db, shift_id)
    if req.status != RequestStatusEnum.pending:
        raise HTTPException(409, "이미 처리된 신청입니다.")

    req_schedule = req.requester_schedule
    if req_schedule is None:
        raise HTTPException(400, "신청자 근무 슬롯이 삭제되었습니다.")

    if req.type == ShiftChangeTypeEnum.exchange:
        tgt_schedule = req.target_schedule
        if tgt_schedule is None:
            raise HTTPException(400, "상대방 근무 슬롯이 삭제되었습니다.")
        # user_id 교환
        req_user_id = req_schedule.user_id
        tgt_user_id = tgt_schedule.user_id
        swapping_ids = [req_schedule.id, tgt_schedule.id]
        if find_conflicting_schedule(
            db, req_user_id, tgt_schedule.work_date, exclude_ids=swapping_ids
        ) or find_conflicting_schedule(
            db, tgt_user_id, req_schedule.work_date, exclude_ids=swapping_ids
        ):
            raise HTTPException(409, "교대할 날짜에 이미 스케줄이 있는 직원이 있어 승인할 수 없습니다.")
        req_schedule.user_id = tgt_user_id
        tgt_schedule.user_id = req_user_id

    else:  # SUBSTITUTE
        if find_conflicting_schedule(
            db, req.target_user_id, req_schedule.work_date, exclude_ids=[req_schedule.id]
        ):
            raise HTTPException(409, "대타 직원에게 이미 해당 날짜 스케줄이 있어 승인할 수 없습니다.")
        # 신청자 슬롯 → 대타 직원으로 변경
        req_schedule.user_id = req.target_user_id

    req.status = RequestStatusEnum.approved
    req.processed_by = admin_user.id
    _notify_decision(
        db, req, "승인", f"{_type_label(req)}가 승인되어 근무표가 바뀌었습니다. {_describe(req)}"
    )

    db.commit()
    db.refresh(req)
    return _build_shift_response(_load_shift(db, shift_id))


def reject_shift_request(
    db: Session, shift_id: int, admin_user: User, reject_reason: str = ""
) -> ShiftRequestResponse:
    if not is_admin(admin_user):
        raise HTTPException(403, "관리자만 근무교대를 반려할 수 있습니다.")

    req = _load_shift(db, shift_id)
    if req.status != RequestStatusEnum.pending:
        raise HTTPException(409, "이미 처리된 신청입니다.")

    req.status = RequestStatusEnum.rejected
    req.processed_by = admin_user.id
    req.reject_reason = reject_reason.strip() if reject_reason else None
    body = f"{_type_label(req)}가 반려되었습니다. {_describe(req)}"
    if req.reject_reason:
        body += f" 사유: {req.reject_reason}"
    _notify_decision(db, req, "반려", body)

    db.commit()
    db.refresh(req)
    return _build_shift_response(_load_shift(db, shift_id))
