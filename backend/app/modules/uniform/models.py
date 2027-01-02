from sqlalchemy import JSON, Column, Date, DateTime, ForeignKey, Integer, String

from app.core.config import now_kst
from app.core.database import Base


class UserUniform(Base):
    """직원이 지금 가지고 있는 유니폼 (직원당 1행)"""

    __tablename__ = "user_uniform"

    id      = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)

    hat                 = Column(String(20), nullable=True, comment="모자 (헌팅캡/페도라)")
    belt                = Column(String(10), nullable=True, comment="벨트 (남/여)")
    top_style           = Column(String(20), nullable=True, comment="긴팔 스타일 (체크/데님)")
    top_size            = Column(String(20), nullable=True, comment="긴팔 사이즈")
    short_sleeve_style  = Column(String(20), nullable=True, comment="반팔 스타일 (체크/데님)")
    short_sleeve_size   = Column(String(20), nullable=True, comment="반팔 사이즈")
    bottom_style        = Column(String(10), nullable=True, comment="하의 종류 (남/여)")
    bottom_size         = Column(String(20), nullable=True, comment="하의 사이즈")
    necktie             = Column(String(10), nullable=True, comment="넥타이 (남/여)")
    issued_dates        = Column(JSON, nullable=True, comment='품목별 지급일 {"hat": "YYYY-MM-DD"}')
    updated_at          = Column(DateTime, nullable=True)


class UniformReturn(Base):
    """반납한 유니폼 기록"""

    __tablename__ = "uniform_return"

    id      = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    item        = Column(String(20), nullable=False, comment="품목 (hat/belt/top/short_sleeve/bottom/necktie)")
    style       = Column(String(20), nullable=False, comment="종류")
    size        = Column(String(20), nullable=True, comment="사이즈")
    issued_on   = Column(Date, nullable=True, comment="지급일 (NULL=기록 전)")
    returned_on = Column(Date, nullable=False, comment="반납일")
    created_at  = Column(DateTime, nullable=False, default=now_kst)


class UniformStock(Base):
    """유니폼 항목별 보유 재고"""

    __tablename__ = "uniform_stock"

    id       = Column(Integer, primary_key=True, autoincrement=True)
    item_key = Column(String(50), nullable=False, unique=True, comment="예: hat_헌팅캡")
    quantity = Column(Integer,    nullable=False, default=0,   comment="보유 재고 수량 (지급한 것 포함)")
