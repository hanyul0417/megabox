from fastapi import APIRouter

from app.modules.admin.routers import admin_router, dayoff_setting_router, users_router
from app.modules.admin.routers.admin import (
    broadcast_router,
    holiday_router,
    shift_preset_router,
)
from app.modules.admin.routers.audit import router as audit_router
from app.modules.admin.routers.dashboard import router as dashboard_router
from app.modules.uniform.routers import admin_router as uniform_admin_router
from app.modules.wage.routers import admin_router as wage_admin_router

api_router = APIRouter()

routers = [
    ("/auth", "로그인관리", "app.modules.auth.routers"),
    ("/schedule", "스케줄관리", "app.modules.schedule.routers.schedule_router"),
    ("/payroll", "급여관리", "app.modules.payroll.router.routers"),
    ("/workstatus", "근태관리", "app.modules.workstatus.routers"),
    ("/community", "커뮤니티관리", "app.modules.community.routers"),
    ("/admin", "관리자", "app.modules.admin.routers"),
    ("/wage", "최저시급관리", "app.modules.wage.routers"),
    ("/notifications", "알림", "app.modules.notification.router"),
    ("/chat", "채팅", "app.modules.chat.routers"),
    ("/showtime", "상영시간표", "app.modules.showtime.routers"),
    ("/files", "자료실", "app.modules.files.routers"),
    ("/handovers", "인수인계", "app.modules.handover.routers"),
    ("/concession", "매점", "app.modules.concession.routers"),
    ("/printouts", "출력물", "app.modules.printout.routers"),
    ("/accounting", "경리", "app.modules.accounting.routers"),
    ("/films", "영화목록", "app.modules.film.routers"),
    ("/lost-found", "분실물", "app.modules.lostfound.routers"),
    ("/contracts", "근로계약서", "app.modules.contract.routers"),
    ("/branch", "지점 소통", "app.modules.branch.routers"),
    ("/uniforms", "유니폼", "app.modules.uniform.routers"),
]

for prefix, tag, module_path in routers:
    module = __import__(module_path, fromlist=["router"])
    api_router.include_router(module.router, prefix=prefix, tags=[tag])


# 관리자 - 유저관리
api_router.include_router(
    users_router,
    prefix="/admin",
    tags=["유저관리"],
)

api_router.include_router(
    admin_router,
    prefix="/admin",
    tags=["4대보험요율관리"],
)

# 관리자 - 최저시급 (기존 유지)
api_router.include_router(
    wage_admin_router,
    prefix="/admin/default-wage",
    tags=["최저시급관리"],
)

api_router.include_router(
    holiday_router,
    prefix="/admin",
    tags=["공휴일관리"],
)

api_router.include_router(
    dashboard_router,
    prefix="/admin",
    tags=["관리자대시보드"],
)

api_router.include_router(
    audit_router,
    prefix="/admin",
    tags=["변경이력"],
)

api_router.include_router(
    shift_preset_router,
    prefix="/admin",
    tags=["시프트프리셋관리"],
)

api_router.include_router(
    dayoff_setting_router,
    prefix="/admin",
    tags=["휴무한도설정"],
)

api_router.include_router(
    broadcast_router,
    prefix="/admin",
    tags=["관리자알림발송"],
)

# 관리자 - 유니폼
api_router.include_router(
    uniform_admin_router,
    prefix="/admin",
    tags=["유니폼"],
)
