from __future__ import annotations

import re
from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from app.modules.auth.models import GenderEnum, PositionEnum, StatusEnum


# ── 아이디 중복 확인 ──────────────────────────────────────────────────────
class UsernameCheckResponse(BaseModel):
    available: bool
    message: str


# ── 약관 동의 ─────────────────────────────────────────────────────────────
class TermsItem(BaseModel):
    key: str
    title: str
    required: bool
    summary: str
    body: str


class TermsResponse(BaseModel):
    version: str
    items: List[TermsItem]


class ConsentRequest(BaseModel):
    terms_version: str
    agree_service: bool
    agree_privacy: bool
    share_phone: bool = False
    share_birth_date: bool = False


# ── 회원가입 ─────────────────────────────────────────────────────────────
class RegisterRequest(BaseModel):
    """직원 자가 회원가입 요청 — PENDING 상태로 저장

    주민등록번호·계좌·보건증은 승인된 뒤 MyDetailsRequest 로 받는다
    """

    consent: ConsentRequest

    # 필수
    username:   str = Field(min_length=3, max_length=50, pattern=r"^[a-zA-Z0-9_]+$")
    password:   str = Field(min_length=8, max_length=100)
    name:       str = Field(min_length=2, max_length=20)
    gender:     GenderEnum
    birth_date: date

    phone: str = Field(min_length=10, max_length=13)
    email: EmailStr

    # 선택
    hire_date:          Optional[date]      = None
    unavailable_days:   Optional[List[int]] = Field(
        default=None, description="0=일요일 ~ 6=토요일"
    )

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, v: str) -> str:
        if not re.search(r"[A-Z]", v):
            raise ValueError("비밀번호에 영문 대문자가 포함되어야 합니다.")
        if not re.search(r"[0-9]", v):
            raise ValueError("비밀번호에 숫자가 포함되어야 합니다.")
        if not re.search(r"[!@#$%^&*]", v):
            raise ValueError("비밀번호에 특수문자(!@#$%^&*)가 포함되어야 합니다.")
        return v

    @field_validator("birth_date")
    @classmethod
    def validate_age(cls, v: date) -> date:
        today = date.today()
        age = today.year - v.year - ((today.month, today.day) < (v.month, v.day))
        if age < 14:
            raise ValueError("만 14세 미만은 가입할 수 없습니다.")
        return v


class MyDetailsRequest(BaseModel):
    """승인된 직원이 처음 로그인했을 때 직접 입력하는 정보"""

    ssn: str = Field(pattern=r"^\d{6}-\d{7}$", description="XXXXXX-XXXXXXX")
    bank_name: Optional[str] = Field(default=None, max_length=50)
    account_number: Optional[str] = Field(default=None, max_length=50)
    health_cert_expire: Optional[date] = None


class RegisterResponse(BaseModel):
    message: str


# ── 로그인 ────────────────────────────────────────────────────────────────
class LoginRequest(BaseModel):
    username: str
    password: str
    # 자동 로그인. 끄면 브라우저를 닫을 때 로그아웃된다
    remember: bool = True


# ── 토큰 응답 ─────────────────────────────────────────────────────────────
class UserMeResponse(BaseModel):
    """로그인/me 엔드포인트 사용자 정보"""
    id:        int
    username:  str
    name:      str
    position:  PositionEnum
    is_active: bool
    is_system: bool
    is_admin:  bool
    status:    StatusEnum
    # 약관 동의 / 승인 후 정보 입력이 필요한지
    needs_consent: bool = False
    needs_details: bool = False

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    """로그인 성공 응답 — Refresh Token은 httpOnly Cookie로 전달"""
    access_token: str
    token_type:   str = "bearer"
    expires_in:   int          # 초 단위 (예: 900 = 15분)
    user:         UserMeResponse


class AccessTokenResponse(BaseModel):
    """Refresh 엔드포인트 응답"""
    access_token: str
    token_type:   str = "bearer"
    expires_in:   int


# ── 기존 /me 응답 (하위 호환) ─────────────────────────────────────────────
class UserResponse(BaseModel):
    id:        int
    username:  str
    name:      str
    position:  str
    is_active: bool

    model_config = {"from_attributes": True}


# ── 스태프 목록 ───────────────────────────────────────────────────────────
class StaffResponse(BaseModel):
    id:       int
    name:     str
    position: PositionEnum

    model_config = {"from_attributes": True}


# ── 프로필 카드 ───────────────────────────────────────────────────────────
class UserCardResponse(BaseModel):
    """커뮤니티 등에서 프로필 클릭 시 노출되는 프로필 카드"""
    id:            int
    name:          str
    position:      str
    gender:        Optional[str] = None
    profile_image: Optional[str] = None
    phone:         Optional[str] = None
    birth_date:    Optional[date] = None  # 비공개 설정 시 타인에게는 None
    show_birth_date: bool = True
    share_phone:   bool = False


# ── 마이페이지 ─────────────────────────────────────────────────────────────
class MyProfileResponse(BaseModel):
    id:               int
    username:         str
    name:             str
    position:         str
    gender:           Optional[str] = None
    birth_date:       Optional[date] = None
    phone:            Optional[str] = None
    email:            Optional[str] = None
    bank_name:        Optional[str] = None
    account_number:   Optional[str] = None
    hire_date:        Optional[date] = None
    profile_image:    Optional[str] = None
    show_birth_date:  bool = True
    share_phone:      bool = False
    terms_agreed_at:  Optional[datetime] = None
    unavailable_days: Optional[List[int]] = None

    model_config = {"from_attributes": True}


class UpdateMyProfileRequest(BaseModel):
    phone:          Optional[str] = None
    email:          Optional[EmailStr] = None
    bank_name:      Optional[str] = None
    account_number: Optional[str] = None
    show_birth_date: Optional[bool] = None
    share_phone:    Optional[bool] = None


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password:     str = Field(min_length=8, max_length=100)

    @field_validator("new_password")
    @classmethod
    def validate_strength(cls, v: str) -> str:
        if not re.search(r"[A-Z]", v):
            raise ValueError("영문 대문자가 포함되어야 합니다.")
        if not re.search(r"[0-9]", v):
            raise ValueError("숫자가 포함되어야 합니다.")
        if not re.search(r"[!@#$%^&*]", v):
            raise ValueError("특수문자(!@#$%^&*)가 포함되어야 합니다.")
        return v

    @model_validator(mode="after")
    def passwords_must_differ(self) -> "ChangePasswordRequest":
        if self.current_password == self.new_password:
            raise ValueError("새 비밀번호는 현재 비밀번호와 달라야 합니다.")
        return self
