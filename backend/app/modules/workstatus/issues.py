"""근태 이상 — 스케줄과 출퇴근 기록을 비교해 지각, 미출근, 퇴근 누락을 찾는다"""

from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, time, timedelta

from sqlalchemy.orm import Session

from app.core.config import now_kst
from app.modules.auth.models import PositionEnum, User
from app.modules.schedule.models.dayoff_models import DayOffRequest, RequestStatusEnum
from app.modules.schedule.models.schedule_models import Schedule
from app.modules.workstatus.models import (
    AttendanceEvent,
    AttendanceRoundingHistory,
    AttendanceSetting,
    EventType,
)
from app.modules.workstatus.services import round_time_15min

# 출퇴근 화면을 쓰는 직급만 확인한다
POSITIONS = (PositionEnum.crew, PositionEnum.leader)
# 야간 근무가 끝나는 시각. 이때까지 퇴근 기록이 없으면 누락으로 본다
NIGHT_END = time(6, 0)


def get_setting(db: Session) -> AttendanceSetting:
    return db.get(AttendanceSetting, 1) or AttendanceSetting(id=1, late_from_minutes=1)


def save_setting(db: Session, late_from_minutes: int) -> AttendanceSetting:
    setting = db.merge(AttendanceSetting(id=1, late_from_minutes=late_from_minutes))
    db.commit()
    return setting


def _original_times(db: Session, year: int, month: int) -> dict[int, time]:
    """시간 보정 전에 실제로 찍은 시각 (여러 번 보정했으면 맨 처음 값)"""
    originals: dict[int, time] = {}
    for history in (
        db.query(AttendanceRoundingHistory)
        .filter_by(year=year, month=month, is_reverted=False)
        .order_by(AttendanceRoundingHistory.id)
    ):
        for item in history.snapshot:
            originals.setdefault(item["event_id"], time.fromisoformat(item["original_time"]))
    return originals


def _minute(value: datetime) -> datetime:
    return value.replace(second=0, microsecond=0)


def _has_left(user: User, day: date) -> bool:
    return (user.retire_date is not None and day > user.retire_date) or (
        user.deleted_at is not None and day >= user.deleted_at.date()
    )


def list_issues(db: Session, year: int, month: int, now: datetime | None = None) -> list[dict]:
    now = now or now_kst().replace(tzinfo=None)
    start = date(year, month, 1)
    end = date(year + month // 12, month % 12 + 1, 1)
    late_from = get_setting(db).late_from_minutes
    users: dict[int, User] = {}

    # 하루에 스케줄이 여러 개면 첫 시작부터 마지막 종료까지를 한 근무로 본다
    shifts: dict[tuple[int, date], tuple[datetime, datetime]] = {}
    for schedule, user in (
        db.query(Schedule, User)
        .join(User, Schedule.user_id == User.id)
        .filter(
            User.position.in_(POSITIONS), Schedule.work_date >= start, Schedule.work_date < end
        )
    ):
        users[user.id] = user
        begins = datetime.combine(schedule.work_date, schedule.start_time)
        ends = datetime.combine(schedule.work_date, schedule.end_time)
        if ends <= begins:
            ends += timedelta(days=1)
        key = (user.id, schedule.work_date)
        if key in shifts:
            begins, ends = min(begins, shifts[key][0]), max(ends, shifts[key][1])
        shifts[key] = (begins, ends)

    originals = _original_times(db, year, month)
    records: dict[tuple[int, date], dict[EventType, datetime]] = defaultdict(dict)
    for event, user in (
        db.query(AttendanceEvent, User)
        .join(User, AttendanceEvent.user_id == User.id)
        .filter(
            User.position.in_(POSITIONS),
            AttendanceEvent.event_type.in_([EventType.CLOCK_IN, EventType.CLOCK_OUT]),
            AttendanceEvent.work_date >= start,
            AttendanceEvent.work_date < end,
        )
    ):
        users[user.id] = user
        clocked = event.event_time
        original = originals.get(event.id)
        # 보정한 뒤 관리자가 다시 고친 기록은 고친 시각을 그대로 쓴다
        if original is not None and round_time_15min(original) == clocked:
            clocked = original
        records[user.id, event.work_date][event.event_type] = datetime.combine(
            event.work_date, clocked
        )

    dayoffs = {
        (user_id, day)
        for user_id, day in db.query(DayOffRequest.user_id, DayOffRequest.request_date).filter(
            DayOffRequest.status == RequestStatusEnum.approved,
            DayOffRequest.request_date >= start,
            DayOffRequest.request_date < end,
        )
    }

    issues = []
    for key in shifts.keys() | records.keys():
        user, day = users[key[0]], key[1]
        shift = shifts.get(key)
        record = records.get(key, {})
        check_in, check_out = record.get(EventType.CLOCK_IN), record.get(EventType.CLOCK_OUT)

        found: list[tuple[str, int | None]] = []
        if shift and check_in is None and now > shift[0]:
            if key not in dayoffs and not _has_left(user, day):
                found.append(("absent", None))
        if shift and check_in:
            late_minutes = int((_minute(check_in) - shift[0]).total_seconds() // 60)
            if late_minutes >= late_from:
                found.append(("late", late_minutes))
        if check_in and check_out is None:
            deadline = datetime.combine(day + timedelta(days=1), NIGHT_END)
            if now >= (max(deadline, shift[1]) if shift else deadline):
                found.append(("no_check_out", None))

        issues += [
            {
                "user_id": user.id,
                "user_name": user.name,
                "position": user.position.value,
                "work_date": day,
                "kind": kind,
                "late_minutes": late_minutes,
                "scheduled_start": shift and shift[0].strftime("%H:%M"),
                "scheduled_end": shift and shift[1].strftime("%H:%M"),
                "check_in": check_in and check_in.strftime("%H:%M"),
                "check_out": check_out and check_out.strftime("%H:%M"),
            }
            for kind, late_minutes in found
        ]
    issues.sort(key=lambda issue: issue["user_name"])
    issues.sort(key=lambda issue: issue["work_date"], reverse=True)
    return issues
