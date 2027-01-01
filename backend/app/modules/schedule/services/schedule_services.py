from __future__ import annotations

from collections import defaultdict
from datetime import date, time
from typing import Dict, Iterable, List, Optional, Tuple

from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload

from app.modules.auth.models import PositionEnum, User
from app.modules.schedule.models.dayoff_models import DayOffRequest, RequestStatusEnum
from app.modules.schedule.models.schedule_models import (
    Schedule,
    ScheduleStatusEnum,
    ScheduleWeek,
    ScheduleWeekMember,
)
from app.modules.schedule.schemas.schedule_schemas import (
    DayOverlapResponse,
    EmployeeOverlapInfo,
    ScheduleCreate,
    ScheduleResponse,
    ScheduleUpdate,
    ScheduleWeekStatusUpdate,
    TimeSlotOverlap,
    WeekMemberResponse,
    WeekOverlapResponse,
    WeekScheduleResponse,
    ScheduleWeekResponse,
)
from app.modules.notification.services import create_notification, create_bulk_notifications
from app.modules.auth.models import StatusEnum
from app.utils.date_utils import get_iso_week_range
from app.utils.permission_utils import is_admin


# ─── 헬퍼 ─────────────────────────────────────────────────

def _fmt_time(t: time) -> str:
    return t.strftime("%H:%M")


def _parse_time(s: str) -> time:
    try:
        h, m = map(int, s.split(":"))
        return time(h, m)
    except Exception:
        raise HTTPException(400, f"잘못된 시간 형식: {s} (HH:MM 필요)")


def _build_schedule_response(schedule: Schedule) -> ScheduleResponse:
    pos = schedule.user.position
    pos_val = pos.value if hasattr(pos, "value") else str(pos)
    return ScheduleResponse(
        id=schedule.id,
        schedule_week_id=schedule.schedule_week_id,
        user_id=schedule.user_id,
        user_name=schedule.user.name if schedule.user else "",
        user_position=pos_val,
        user_hire_date=schedule.user.hire_date if schedule.user else None,
        user_gender=(
            schedule.user.gender.value if schedule.user and schedule.user.gender else None
        ),
        user_profile_image=schedule.user.profile_image if schedule.user else None,
        work_date=schedule.work_date,
        start_time=_fmt_time(schedule.start_time),
        end_time=_fmt_time(schedule.end_time),
    )


def _build_week_response(week: ScheduleWeek) -> ScheduleWeekResponse:
    return ScheduleWeekResponse(
        id=week.id,
        year=week.year,
        week_number=week.week_number,
        status=week.status,
        created_by=week.created_by,
        created_at=week.created_at,
        updated_at=week.updated_at,
    )


def _is_future_week(year: int, week_number: int) -> bool:
    week_start, _ = get_iso_week_range(year, week_number)
    return week_start > date.today()


# ─── 주차 관리 ──────────────────────────────────────────────

def get_or_create_schedule_week(
    db: Session, year: int, week_number: int, user: User
) -> ScheduleWeek:
    if not is_admin(user):
        raise HTTPException(403, "관리자만 스케줄 주차를 생성할 수 있습니다.")

    week = (
        db.query(ScheduleWeek)
        .filter(ScheduleWeek.year == year, ScheduleWeek.week_number == week_number)
        .first()
    )
    if week is None:
        week = ScheduleWeek(year=year, week_number=week_number, created_by=user.id)
        db.add(week)
        db.commit()
        db.refresh(week)
    return week


def _get_or_create_week_for_date(db: Session, work_date: date, user: User) -> ScheduleWeek:
    """근무 날짜가 실제로 속한 ISO 주차를 반환한다 (없으면 생성)."""
    iso_year, iso_week, _ = work_date.isocalendar()
    return get_or_create_schedule_week(db, iso_year, iso_week, user)


def find_conflicting_schedule(
    db: Session,
    user_id: int,
    work_date: date,
    exclude_ids: Iterable[int] = (),
) -> Optional[Schedule]:
    """같은 직원의 같은 날짜 스케줄을 찾는다. 주차가 아닌 실제 근무 날짜 기준이다."""
    query = db.query(Schedule).filter(
        Schedule.user_id == user_id,
        Schedule.work_date == work_date,
    )
    excluded = list(exclude_ids)
    if excluded:
        query = query.filter(Schedule.id.notin_(excluded))
    return query.first()


def update_week_status(
    db: Session,
    year: int,
    week_number: int,
    data: ScheduleWeekStatusUpdate,
    user: User,
) -> ScheduleWeekResponse:
    if not is_admin(user):
        raise HTTPException(403, "관리자만 스케줄 상태를 변경할 수 있습니다.")

    week = (
        db.query(ScheduleWeek)
        .filter(ScheduleWeek.year == year, ScheduleWeek.week_number == week_number)
        .first()
    )
    if week is None:
        raise HTTPException(404, "해당 주차 스케줄이 존재하지 않습니다.")

    week.status = data.status
    db.commit()
    db.refresh(week)

    # 스케줄 확정 시 전체 활성 직원에게 알림
    if data.status == ScheduleStatusEnum.confirmed:
        week_start, week_end = get_iso_week_range(year, week_number)
        recipient_ids = [
            u.id for u in db.query(User.id).filter(
                User.position != PositionEnum.system,
                User.is_active == True,  # noqa: E712
                User.status == StatusEnum.approved,
            ).all()
        ]
        create_bulk_notifications(
            db,
            recipient_ids=recipient_ids,
            title="스케줄 확정",
            body=f"{week_start.month}월 {week_start.day}일 ~ {week_end.month}월 {week_end.day}일 스케줄이 확정되었습니다.",
            link="/schedule",
        )
        db.commit()

    return _build_week_response(week)


# ─── 주간 스케줄 조회 ──────────────────────────────────────

def get_week_schedules(
    db: Session,
    year: int,
    week_number: int,
    current_user: User,
) -> WeekScheduleResponse:
    """
    미래 주차 가시성 규칙:
    - 관리자: 항상 조회 가능
    - 일반 직원: CONFIRMED 상태여야만 미래 주차 조회 가능
    """
    week = (
        db.query(ScheduleWeek)
        .filter(ScheduleWeek.year == year, ScheduleWeek.week_number == week_number)
        .first()
    )

    if _is_future_week(year, week_number) and not is_admin(current_user):
        if week is None or week.status == ScheduleStatusEnum.draft:
            return WeekScheduleResponse(
                week=_build_week_response(week) if week else None,
                schedules=[],
            )

    # schedule_week_id가 아닌 실제 근무 날짜 기준으로 월~일 범위만 조회
    week_start, week_end = get_iso_week_range(year, week_number)
    schedules_q = (
        db.query(Schedule)
        .options(joinedload(Schedule.user))
        .filter(Schedule.work_date >= week_start, Schedule.work_date <= week_end)
        .order_by(Schedule.work_date, Schedule.start_time)
        .all()
    )

    return WeekScheduleResponse(
        week=_build_week_response(week) if week else None,
        schedules=[_build_schedule_response(s) for s in schedules_q],
    )


# ─── 스케줄 CRUD ───────────────────────────────────────────

_DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토']  # unavailable_days 인코딩과 동일 (0=일~6=토)


def _to_unavailable_day_index(work_date) -> int:
    """Python weekday()(0=월~6=일)를 unavailable_days 인코딩(0=일~6=토)으로 변환"""
    return (work_date.weekday() + 1) % 7


def create_schedule(
    db: Session,
    schedule_week_id: int,
    data: ScheduleCreate,
    user: User,
) -> ScheduleResponse:
    if not is_admin(user):
        raise HTTPException(403, "관리자만 스케줄을 생성할 수 있습니다.")

    week = db.query(ScheduleWeek).filter(ScheduleWeek.id == schedule_week_id).first()
    if week is None:
        raise HTTPException(404, "해당 주차 스케줄이 존재하지 않습니다.")

    # 고정 불가 요일 확인 (unavailable_days는 0=일~6=토 인코딩). force=True면 우회.
    employee = db.query(User).filter(User.id == data.user_id).first()
    if employee is None:
        raise HTTPException(404, "직원을 찾을 수 없습니다.")
    if employee.unavailable_days and not data.force:
        work_weekday = _to_unavailable_day_index(data.work_date)
        if work_weekday in employee.unavailable_days:
            day_label = _DAY_LABELS[work_weekday]
            raise HTTPException(
                status_code=409,
                detail={
                    "code": "UNAVAILABLE_DAY_CONFLICT",
                    "message": f"{employee.name}님의 고정 불가 요일({day_label}요일)에는 스케줄을 등록할 수 없습니다.",
                },
            )

    dayoff_exists = (
        db.query(DayOffRequest)
        .filter(
            DayOffRequest.user_id == data.user_id,
            DayOffRequest.request_date == data.work_date,
            DayOffRequest.status.in_([RequestStatusEnum.pending, RequestStatusEnum.approved]),
        )
        .first()
    )
    if dayoff_exists:
        status_label = "대기중" if dayoff_exists.status == RequestStatusEnum.pending else "승인된"
        raise HTTPException(
            status_code=409,
            detail={
                "code": "DAYOFF_CONFLICT",
                "message": f"{data.work_date} 날짜에 {status_label} 휴무 신청이 있어 스케줄을 등록할 수 없습니다.",
                "dayoff_status": dayoff_exists.status.value,
            },
        )

    if find_conflicting_schedule(db, data.user_id, data.work_date):
        raise HTTPException(409, "해당 직원에게 이미 해당 날짜 스케줄이 존재합니다.")

    # 요청의 주차와 무관하게 근무 날짜가 속한 주차에 저장
    target_week = _get_or_create_week_for_date(db, data.work_date, user)

    schedule = Schedule(
        schedule_week_id=target_week.id,
        user_id=data.user_id,
        work_date=data.work_date,
        start_time=_parse_time(data.start_time),
        end_time=_parse_time(data.end_time),
    )
    db.add(schedule)
    db.commit()
    db.refresh(schedule)

    result = (
        db.query(Schedule)
        .options(joinedload(Schedule.user))
        .filter(Schedule.id == schedule.id)
        .first()
    )
    return _build_schedule_response(result)


def update_schedule(
    db: Session,
    schedule_id: int,
    data: ScheduleUpdate,
    user: User,
) -> ScheduleResponse:
    if not is_admin(user):
        raise HTTPException(403, "관리자만 스케줄을 수정할 수 있습니다.")

    schedule = (
        db.query(Schedule)
        .options(joinedload(Schedule.user))
        .filter(Schedule.id == schedule_id)
        .first()
    )
    if schedule is None:
        raise HTTPException(404, "존재하지 않는 스케줄입니다.")

    if data.work_date and data.work_date != schedule.work_date:
        # 고정 불가 요일 확인 (unavailable_days는 0=일~6=토 인코딩). force=True면 우회.
        emp = db.query(User).filter(User.id == schedule.user_id).first()
        if emp and emp.unavailable_days and not data.force:
            work_weekday = _to_unavailable_day_index(data.work_date)
            if work_weekday in emp.unavailable_days:
                day_label = _DAY_LABELS[work_weekday]
                raise HTTPException(
                    status_code=409,
                    detail={
                        "code": "UNAVAILABLE_DAY_CONFLICT",
                        "message": f"{emp.name}님의 고정 불가 요일({day_label}요일)에는 스케줄을 등록할 수 없습니다.",
                    },
                )

        dayoff_exists = (
            db.query(DayOffRequest)
            .filter(
                DayOffRequest.user_id == schedule.user_id,
                DayOffRequest.request_date == data.work_date,
                DayOffRequest.status.in_(
                    [RequestStatusEnum.pending, RequestStatusEnum.approved]
                ),
            )
            .first()
        )
        if dayoff_exists:
            raise HTTPException(409, "해당 직원이 변경할 날짜에 휴무 신청 중입니다.")

        if find_conflicting_schedule(
            db, schedule.user_id, data.work_date, exclude_ids=[schedule.id]
        ):
            raise HTTPException(409, "해당 직원에게 이미 해당 날짜 스케줄이 존재합니다.")

    if data.work_date:
        # 날짜를 옮기면 주차도 함께 옮겨 schedule_week_id와 work_date를 일치시킨다
        target_week = _get_or_create_week_for_date(db, data.work_date, user)
        schedule.schedule_week_id = target_week.id
        schedule.work_date = data.work_date
    if data.start_time:
        schedule.start_time = _parse_time(data.start_time)
    if data.end_time:
        schedule.end_time = _parse_time(data.end_time)

    db.commit()
    db.refresh(schedule)

    # 스케줄 변경 시 해당 직원에게 알림 (확정(CONFIRMED)된 주차에서만 — 초안 단계는 알림 없음)
    if schedule.user_id != user.id and schedule.schedule_week.status == ScheduleStatusEnum.confirmed:
        wd = schedule.work_date
        create_notification(
            db,
            recipient_id=schedule.user_id,
            title="스케줄 변경",
            body=f"{wd.month}월 {wd.day}일 스케줄이 변경되었습니다.",
            link="/schedule",
        )
        db.commit()

    return _build_schedule_response(schedule)


def delete_schedule(db: Session, schedule_id: int, user: User) -> dict:
    if not is_admin(user):
        raise HTTPException(403, "관리자만 스케줄을 삭제할 수 있습니다.")

    schedule = db.query(Schedule).filter(Schedule.id == schedule_id).first()
    if schedule is None:
        raise HTTPException(404, "존재하지 않는 스케줄입니다.")

    # ShiftRequest 중 해당 schedule_id를 참조하는 레코드 먼저 삭제
    from app.modules.schedule.models.shift_models import ShiftRequest

    db.query(ShiftRequest).filter(
        (ShiftRequest.requester_schedule_id == schedule_id)
        | (ShiftRequest.target_schedule_id == schedule_id)
    ).delete(synchronize_session="fetch")

    db.delete(schedule)
    db.commit()
    return {"message": "스케줄이 삭제되었습니다."}


def get_schedule_users(db: Session, current_user: Optional[User] = None) -> List[User]:
    query = db.query(User).filter(
        User.position != PositionEnum.system,
        User.status == "approved",
        User.is_active.is_(True),
    )
    if current_user is not None and not is_admin(current_user):
        query = query.filter(User.id != current_user.id)
    return query.order_by(User.name).all()


# ─── 주별 근무 명단 (관리자) ───────────────────────────────

def get_week_members(
    db: Session, year: int, week_number: int, user: User
) -> List[WeekMemberResponse]:
    """그 주에 지정한 직원. 퇴사한 직원은 빼고, 지정하지 않은 주는 빈 목록이다"""
    if not is_admin(user):
        raise HTTPException(403, "관리자만 근무 명단을 볼 수 있습니다.")

    member_ids = {
        user_id
        for (user_id,) in db.query(ScheduleWeekMember.user_id)
        .join(ScheduleWeek, ScheduleWeek.id == ScheduleWeekMember.schedule_week_id)
        .filter(ScheduleWeek.year == year, ScheduleWeek.week_number == week_number)
    }
    return [
        WeekMemberResponse(
            user_id=u.id,
            user_name=u.name,
            user_position=u.position.value,
            user_hire_date=u.hire_date,
            user_gender=u.gender.value if u.gender else None,
            user_profile_image=u.profile_image,
        )
        for u in get_schedule_users(db)
        if u.id in member_ids
    ]


def set_week_members(
    db: Session, year: int, week_number: int, user_ids: List[int], user: User
) -> None:
    """그 주의 명단을 통째로 바꾼다. 이미 등록한 스케줄은 건드리지 않는다"""
    if not is_admin(user):
        raise HTTPException(403, "관리자만 근무 명단을 지정할 수 있습니다.")
    selected = set(user_ids)
    if not selected <= {u.id for u in get_schedule_users(db)}:
        raise HTTPException(400, "근무표에 넣을 수 없는 직원이 있습니다. 새로고침 후 다시 시도해 주세요.")

    week = get_or_create_schedule_week(db, year, week_number, user)
    db.query(ScheduleWeekMember).filter_by(schedule_week_id=week.id).delete()
    db.add_all(
        ScheduleWeekMember(schedule_week_id=week.id, user_id=user_id)
        for user_id in sorted(selected)
    )
    db.commit()


# ─── Sweep Line 시간 겹침 분석 ─────────────────────────────

def _time_to_minutes(t: time) -> int:
    return t.hour * 60 + t.minute


def _minutes_to_time_str(minutes: int) -> str:
    h = minutes // 60
    m = minutes % 60
    return f"{h:02d}:{m:02d}"


def _calculate_day_overlaps(schedules: List[Schedule]) -> List[TimeSlotOverlap]:
    if not schedules:
        return []

    events: List[Tuple[int, int, int, str, str]] = []
    for s in schedules:
        start_min = _time_to_minutes(s.start_time)
        end_min = _time_to_minutes(s.end_time)
        pos = s.user.position if s.user else ""
        pos_val = pos.value if hasattr(pos, "value") else str(pos)
        name = s.user.name if s.user else ""
        events.append((start_min, 1, s.user_id, name, pos_val))
        events.append((end_min, -1, s.user_id, name, pos_val))

    # 같은 시간이면 종료(-1)를 시작(+1)보다 먼저 처리
    events.sort(key=lambda x: (x[0], x[1]))

    slots: List[TimeSlotOverlap] = []
    current_employees: Dict[int, dict] = {}
    prev_time: Optional[int] = None

    for time_val, event_type, user_id, name, position in events:
        if prev_time is not None and prev_time < time_val and current_employees:
            slots.append(
                TimeSlotOverlap(
                    start_time=_minutes_to_time_str(prev_time),
                    end_time=_minutes_to_time_str(time_val),
                    employees=[
                        EmployeeOverlapInfo(
                            user_id=uid,
                            name=emp["name"],
                            position=emp["position"],
                        )
                        for uid, emp in current_employees.items()
                    ],
                    count=len(current_employees),
                )
            )

        if event_type == 1:
            current_employees[user_id] = {"name": name, "position": position}
        else:
            current_employees.pop(user_id, None)

        prev_time = time_val

    return slots


def calculate_time_overlap(
    db: Session,
    year: int,
    week_number: int,
) -> WeekOverlapResponse:
    week_start, week_end = get_iso_week_range(year, week_number)
    schedules = (
        db.query(Schedule)
        .options(joinedload(Schedule.user))
        .filter(Schedule.work_date >= week_start, Schedule.work_date <= week_end)
        .order_by(Schedule.work_date, Schedule.start_time)
        .all()
    )

    by_date: Dict[date, List[Schedule]] = defaultdict(list)
    for s in schedules:
        by_date[s.work_date].append(s)

    days = []
    for work_date in sorted(by_date.keys()):
        slots = _calculate_day_overlaps(by_date[work_date])
        days.append(DayOverlapResponse(work_date=str(work_date), slots=slots))

    return WeekOverlapResponse(year=year, week_number=week_number, days=days)
