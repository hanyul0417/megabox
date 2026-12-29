"""근무 전날 저녁에 보내는 알림"""
from datetime import date, datetime, timedelta

from sqlalchemy.orm import Session

from app.modules.auth.models import StatusEnum, User
from app.modules.notification.models import Notification
from app.modules.notification.services import create_notification
from app.modules.schedule.models.dayoff_models import DayOffRequest, RequestStatusEnum
from app.modules.schedule.models.schedule_models import (
    Schedule,
    ScheduleStatusEnum,
    ScheduleWeek,
)

REMINDER_HOUR = 20  # 매일 20시에 보낸다
REMINDER_UNTIL_HOUR = 22  # 서버가 꺼져 있었으면 22시 전까지만 늦게라도 보낸다
TITLE = "내일 근무"


def send_shift_reminders(db: Session, today: date) -> int:
    """내일 근무하는 직원에게 알린다. 다시 실행해도 같은 사람에게 두 번 보내지 않는다."""
    tomorrow = today + timedelta(days=1)
    iso = tomorrow.isocalendar()

    # 다음 주 스케줄은 확정 전까지 직원에게 보이지 않으므로 알리지 않는다
    if (iso.year, iso.week) != tuple(today.isocalendar())[:2]:
        week = (
            db.query(ScheduleWeek)
            .filter(ScheduleWeek.year == iso.year, ScheduleWeek.week_number == iso.week)
            .first()
        )
        if week is None or week.status != ScheduleStatusEnum.confirmed:
            return 0

    dayoff_ids = {
        user_id
        for (user_id,) in db.query(DayOffRequest.user_id).filter(
            DayOffRequest.request_date == tomorrow,
            DayOffRequest.status == RequestStatusEnum.approved,
        )
    }
    prefix = f"내일({tomorrow.month}월 {tomorrow.day}일)"
    notified_ids = {
        user_id
        for (user_id,) in db.query(Notification.recipient_id).filter(
            Notification.title == TITLE,
            Notification.body.startswith(prefix),
            Notification.created_at >= datetime.utcnow() - timedelta(days=2),
        )
    }

    shifts: dict[int, list[str]] = {}
    for schedule in (
        db.query(Schedule)
        .join(User, Schedule.user_id == User.id)
        .filter(
            Schedule.work_date == tomorrow,
            User.is_active == True,  # noqa: E712
            User.status == StatusEnum.approved,
        )
        .order_by(Schedule.start_time)
    ):
        shifts.setdefault(schedule.user_id, []).append(
            f"{schedule.start_time:%H:%M}~{schedule.end_time:%H:%M}"
        )

    recipients = shifts.keys() - dayoff_ids - notified_ids
    for user_id in recipients:
        create_notification(
            db,
            recipient_id=user_id,
            title=TITLE,
            body=f"{prefix} {', '.join(shifts[user_id])} 근무입니다.",
            link="/schedule",
        )
    db.commit()
    return len(recipients)
