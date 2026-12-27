from sqlalchemy import Column, Integer, String

from app.core.config import CreatedAtMixin
from app.core.database import Base


class Distributor(CreatedAtMixin, Base):
    """배급사. 담당자·이메일·연락처가 여러 개면 줄바꿈으로 나눠 저장한다"""

    __tablename__ = "accounting_distributor"

    id = Column(Integer, primary_key=True)
    name = Column(String(100), nullable=False, comment="업체명")
    bank = Column(String(100), nullable=False, default="", comment="은행")
    account_number = Column(String(100), nullable=False, default="", comment="계좌번호")
    manager = Column(String(200), nullable=False, default="", comment="부금담당자")
    email = Column(String(500), nullable=False, default="", comment="이메일")
    phone = Column(String(200), nullable=False, default="", comment="연락처")
