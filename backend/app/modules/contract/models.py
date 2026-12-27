from sqlalchemy import JSON, CHAR, Column, Date, DateTime, ForeignKey, Integer, String
from sqlalchemy.dialects.mysql import MEDIUMBLOB
from sqlalchemy.orm import deferred

from app.core.config import CreatedAtMixin
from app.core.database import Base


class CompanySeal(Base):
    """계약서에 찍는 회사 도장 (한 개만 둔다)"""

    __tablename__ = "contract_seal"

    id = Column(Integer, primary_key=True)
    image = Column(MEDIUMBLOB, nullable=False, comment="배경이 투명한 PNG")
    updated_by = Column(String(20), nullable=False, comment="등록한 관리자")
    updated_at = Column(DateTime, nullable=False)


class LaborContract(CreatedAtMixin, Base):
    """전자 근로계약서와 사직서. 만든 뒤에는 내용을 고치지 않는다 (바뀌면 취소하고 새로 만든다)"""

    __tablename__ = "labor_contract"

    id = Column(Integer, primary_key=True)
    kind = Column(String(10), nullable=False, comment="full=계약서 전체, addendum=별첨만, resign=사직서")
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
        comment="직원 계정 (가입 전이면 NULL)",
    )
    name = Column(String(20), nullable=False)
    birth_date = Column(Date, nullable=False)
    phone = Column(String(20), nullable=False)
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True, comment="종료일 (NULL=무기한)")
    document = Column(JSON, nullable=False, comment="보낸 시점의 계약서 전체 내용")
    seal = deferred(Column(MEDIUMBLOB, nullable=True, comment="보낸 시점의 회사 도장"))
    created_by = Column(String(20), nullable=False, comment="보낸 관리자")

    # 링크와 비밀번호는 해시만 저장한다. 잊어버리면 다시 만든다
    token_hash = Column(CHAR(64), nullable=False, unique=True)
    password_hash = Column(String(255), nullable=False)
    failed_count = Column(Integer, nullable=False, default=0, comment="비밀번호를 틀린 횟수")
    expires_at = Column(DateTime, nullable=False, comment="링크 만료 시각")
    canceled_at = Column(DateTime, nullable=True)

    opened_at = Column(DateTime, nullable=True, comment="비밀번호를 넣고 처음 연 시각")
    signed_at = Column(DateTime, nullable=True)
    signed_ip = Column(String(45), nullable=True)
    signed_agent = Column(String(300), nullable=True, comment="서명한 기기 정보")
    signature = deferred(Column(MEDIUMBLOB, nullable=True))
    pdf = deferred(Column(MEDIUMBLOB, nullable=True, comment="서명이 끝난 계약서"))
    pdf_hash = Column(CHAR(64), nullable=True, comment="PDF 의 SHA-256 (변경 여부 확인용)")
