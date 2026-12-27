from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, String

from app.core.config import CreatedAtMixin
from app.core.database import Base

# 직원이 퇴사해도 누가 처리했는지 남도록 이름을 함께 저장한다


class FoundItem(CreatedAtMixin, Base):
    """출퇴근 화면 > 분실물: 습득해서 보관 중인 물건"""

    __tablename__ = "found_item"

    id = Column(Integer, primary_key=True)
    code = Column(String(6), nullable=False, unique=True, comment="물건에 적는 접수번호")
    found_date = Column(Date, nullable=False, comment="습득일")
    place = Column(String(100), nullable=False, comment="습득 장소")
    item = Column(String(500), nullable=False, comment="습득물")
    finder_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    finder_name = Column(String(20), nullable=False, comment="습득자")

    returned_at = Column(DateTime, nullable=True, comment="찾아간 시각 (NULL=보관 중)")
    receiver_name = Column(String(50), nullable=False, default="", comment="찾아간 고객명")
    receiver_phone = Column(String(30), nullable=False, default="", comment="찾아간 고객 연락처")
    handler_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    handler_name = Column(String(20), nullable=False, default="", comment="물건을 건넨 직원")


class LostReport(CreatedAtMixin, Base):
    """출퇴근 화면 > 분실물: 고객이 잃어버렸다고 접수한 내용"""

    __tablename__ = "lost_report"

    id = Column(Integer, primary_key=True)
    lost_date = Column(Date, nullable=False, comment="분실일")
    customer_name = Column(String(50), nullable=False, comment="고객명")
    phone = Column(String(30), nullable=False, comment="연락처")
    place = Column(String(100), nullable=False, default="", comment="분실 장소")
    item = Column(String(100), nullable=False, comment="분실물")
    detail = Column(String(1000), nullable=False, default="", comment="상세 설명")
    resolved_at = Column(DateTime, nullable=True, comment="처리 완료 시각 (NULL=찾는 중)")
