from datetime import date, datetime, time
from typing import List, Literal, Optional

from pydantic import BaseModel, Field

from app.modules.workstatus.models import EventType


# ── 단일 이벤트 ──────────────────────────────────────────
class AttendanceEventOut(BaseModel):
    id: int
    user_id: int
    work_date: date
    event_type: EventType
    event_time: time

    model_config = {"from_attributes": True}


# ── 하루 근태 요약 (API 응답용) ──────────────────────────
class DailySummary(BaseModel):
    """출근~퇴근 하루 요약 (키오스크 + 관리자 공용)"""
    user_id: int
    user_name: Optional[str] = None
    position: Optional[str] = None
    work_date: date
    # 기존 프론트 호환: check_in / check_out 필드명 유지
    check_in: Optional[time] = None
    break_start: Optional[time] = None
    break_end: Optional[time] = None
    check_out: Optional[time] = None
    total_work_hours: Optional[float] = None
    day_hours: Optional[float] = None
    night_hours: Optional[float] = None
    break_warning: Optional[str] = None
    note: Optional[str] = None

    model_config = {"from_attributes": True}


# ── 키오스크 ─────────────────────────────────────────────
class KioskEmployeeDTO(BaseModel):
    id: int
    name: str
    position: str
    username: str
    gender: Optional[str] = None  # "남" / "여" (기본 프로필 아이콘용)
    profile_image: Optional[str] = None

    model_config = {"from_attributes": True}


class KioskEmployeesResponse(BaseModel):
    items: List[KioskEmployeeDTO]


class KioskActionInput(BaseModel):
    user_id: int


# ── 관리자 근태 조회 ─────────────────────────────────────
class MonthlyAttendanceResponse(BaseModel):
    records: List[DailySummary]
    total: int


# ── 엑셀 업로드 결과 ─────────────────────────────────────
class BulkImportResult(BaseModel):
    success_count: int
    error_count: int
    errors: List[str]


# ── 관리자 CRUD ──────────────────────────────────────────
class AdminRecordCreateRequest(BaseModel):
    user_id: int
    work_date: date
    check_in: time
    break_start: Optional[time] = None
    break_end: Optional[time] = None
    check_out: Optional[time] = None
    note: Optional[str] = None


class AdminRecordUpdateRequest(BaseModel):
    check_in: time
    break_start: Optional[time] = None
    break_end: Optional[time] = None
    check_out: Optional[time] = None
    note: Optional[str] = None


# ── 근태 이상 ─────────────────────────────────────────────

class AttendanceIssue(BaseModel):
    user_id: int
    user_name: str
    position: str
    work_date: date
    kind: Literal["late", "absent", "no_check_out"]
    late_minutes: Optional[int]  # 지각일 때만
    # HH:MM. 출퇴근은 시간 보정 전에 실제로 찍은 시각
    scheduled_start: Optional[str]
    scheduled_end: Optional[str]
    check_in: Optional[str]
    check_out: Optional[str]


class AttendanceSettingSchema(BaseModel):
    # 5 이면 5분 늦은 것부터 지각. 1 이면 1분만 늦어도 지각
    late_from_minutes: int = Field(ge=1, le=60)

    model_config = {"from_attributes": True}


# ── 시간 보정 ─────────────────────────────────────────────

class RoundTimesRequest(BaseModel):
    year: int
    month: int
    password: str


class RoundTimesResponse(BaseModel):
    history_id: int
    adjusted_count: int


class RoundingHistoryResponse(BaseModel):
    id: int
    applied_at: datetime
    adjusted_count: int
    is_reverted: bool


class RevertRoundingResponse(BaseModel):
    restored_count: int
