from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.config import now_kst
from app.modules.auth.models import PositionEnum, User, UserConsent
from app.modules.auth.schemas import ConsentRequest
from app.modules.auth.terms import TERMS_VERSION


def needs_consent(user: User) -> bool:
    return user.position != PositionEnum.system and user.terms_version != TERMS_VERSION


def needs_details(user: User) -> bool:
    """승인 후 직접 입력하는 정보(주민등록번호 등)를 아직 넣지 않았는지"""
    return user.position != PositionEnum.system and not user.ssn


def validate(consent: ConsentRequest) -> None:
    if consent.terms_version != TERMS_VERSION:
        raise HTTPException(409, "약관이 바뀌었습니다. 새로고침한 뒤 다시 확인해 주세요.")
    if not (consent.agree_service and consent.agree_privacy):
        raise HTTPException(400, "필수 약관에 동의해 주세요.")


def record(db: Session, user: User) -> None:
    """현재 동의 상태를 이력으로 남긴다"""
    db.add(
        UserConsent(
            user=user,
            terms_version=user.terms_version,
            share_phone=user.share_phone,
            share_birth_date=user.show_birth_date,
            created_at=now_kst().replace(tzinfo=None),
        )
    )


def apply(db: Session, user: User, consent: ConsentRequest) -> None:
    validate(consent)
    user.terms_version = consent.terms_version
    user.terms_agreed_at = now_kst().replace(tzinfo=None)
    user.share_phone = consent.share_phone
    user.show_birth_date = consent.share_birth_date
    record(db, user)
