import re
from datetime import date, datetime, timedelta
from typing import Annotated, Literal, Optional

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints, model_validator

DAY = 24 * 60
MAX_IMAGE_TEXT = 1_500_000


def _phone(value: str) -> str:
    digits = re.sub(r"\D", "", value)
    if not re.fullmatch(r"01\d{8,9}", digits):
        raise ValueError("휴대폰 번호를 확인해 주세요.")
    return f"{digits[:3]}-{digits[3:-4]}-{digits[-4:]}"


Phone = Annotated[str, AfterValidator(_phone)]
Time = Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]
# 화면에서 만든 투명 PNG (data:image/png;base64,…)
PngText = Annotated[
    str, StringConstraints(pattern=r"^data:image/png;base64,", max_length=MAX_IMAGE_TEXT)
]
Password = Annotated[str, StringConstraints(pattern=r"^\d{6}$")]


def _minutes(time: str) -> int:
    return int(time[:2]) * 60 + int(time[3:])


class WorkDay(BaseModel):
    day: int = Field(ge=0, le=6, description="0=월 ~ 6=일")
    start: Time
    end: Time
    break_start: Optional[Time] = None
    break_end: Optional[Time] = None

    @property
    def minutes(self) -> int:
        """휴게시간을 뺀 근로시간 (자정을 넘기는 근무 포함)"""
        start = _minutes(self.start)
        length = (_minutes(self.end) - start) % DAY
        if not self.break_start or not self.break_end:
            return length
        return length - (_minutes(self.break_end) - _minutes(self.break_start)) % DAY

    @model_validator(mode="after")
    def check_times(self):
        start = _minutes(self.start)
        length = (_minutes(self.end) - start) % DAY
        if length == 0:
            raise ValueError("시업과 종업 시각이 같습니다.")
        if bool(self.break_start) != bool(self.break_end):
            raise ValueError("휴게시간은 시작과 끝을 모두 입력해 주세요.")
        rest = 0
        if self.break_start and self.break_end:
            rest_from = (_minutes(self.break_start) - start) % DAY
            rest = (_minutes(self.break_end) - _minutes(self.break_start)) % DAY
            if rest == 0 or rest_from + rest > length:
                raise ValueError("휴게시간은 근무시간 안에 있어야 합니다.")
        worked = length - rest
        needed = 60 if worked >= 8 * 60 else 30 if worked >= 4 * 60 else 0
        if rest < needed:
            raise ValueError(f"휴게시간이 {needed}분 이상 필요합니다.")
        return self


class ContractRequest(BaseModel):
    kind: Literal["full", "addendum"]
    user_id: Optional[int] = None
    name: str = Field(min_length=1, max_length=20)
    birth_date: date
    phone: Phone
    start_date: date
    end_date: Optional[date] = Field(None, description="없으면 무기한")
    effective_date: date
    weekly_off: Optional[int] = Field(None, ge=0, le=6)
    wage: Optional[int] = Field(None, gt=0, le=1_000_000)
    days: list[WorkDay] = Field(min_length=1, max_length=7)

    model_config = ConfigDict(str_strip_whitespace=True)

    @model_validator(mode="after")
    def check(self):
        if self.end_date and self.end_date < self.start_date:
            raise ValueError("계약 종료일은 시작일보다 빠를 수 없습니다.")
        if len({day.day for day in self.days}) != len(self.days):
            raise ValueError("같은 요일이 두 번 들어 있습니다.")
        if self.weekly_off in {day.day for day in self.days}:
            raise ValueError("주휴일은 근무하지 않는 요일이어야 합니다.")
        if self.kind == "full" and self.wage is None:
            raise ValueError("시급을 입력해 주세요.")
        return self


class ResignationRequest(BaseModel):
    user_id: int


class ContractResponse(BaseModel):
    id: int
    kind: str
    user_id: Optional[int]
    name: str
    birth_date: date
    phone: str
    start_date: Optional[date]
    end_date: Optional[date]
    document: dict
    status: Literal["waiting", "opened", "signed", "locked", "expired", "canceled"]
    created_by: str
    created_at: datetime
    expires_at: datetime
    opened_at: Optional[datetime]
    signed_at: Optional[datetime]
    signed_ip: Optional[str]
    signed_agent: Optional[str]
    pdf_hash: Optional[str]

    model_config = ConfigDict(from_attributes=True)


class LinkResponse(BaseModel):
    """링크와 비밀번호는 만들 때 한 번만 보여준다"""

    kind: str
    name: str
    token: str
    password: str
    expires_at: datetime


class EmployeeOption(BaseModel):
    id: int
    name: str
    position: str
    birth_date: Optional[date]
    phone: Optional[str]
    wage: int

    model_config = ConfigDict(from_attributes=True)


class OptionsResponse(BaseModel):
    employees: list[EmployeeOption]
    minimum_wages: dict[int, int]


class SealRequest(BaseModel):
    image: PngText


class SealResponse(BaseModel):
    image: str
    updated_by: str
    updated_at: datetime


class SignaturesResponse(BaseModel):
    seal: Optional[str]
    signature: Optional[str]


class MyContractResponse(BaseModel):
    id: int
    kind: str
    start_date: Optional[date]
    end_date: Optional[date]
    signed_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SignPageResponse(BaseModel):
    """비밀번호를 넣기 전에 보이는 정보"""

    kind: str
    name: str
    status: str


class PasswordRequest(BaseModel):
    password: Password


class SignRequest(PasswordRequest):
    # 근로계약서
    address: str = Field("", max_length=200)
    # 사직서
    last_work_date: Optional[date] = None
    reason: str = Field("", max_length=500)

    signature: PngText
    agree_contract: Literal[True]
    agree_privacy: Literal[True]

    model_config = ConfigDict(str_strip_whitespace=True)


class SignDocumentResponse(BaseModel):
    document: dict
    expires_at: datetime
    signed_at: Optional[datetime]
    # 서명이 끝났을 때만 있다. 30분 동안 쓸 수 있는 내려받기 주소
    pdf_path: Optional[str]


def link_expiry(now: datetime, days: int) -> datetime:
    return (now + timedelta(days=days)).replace(microsecond=0)
