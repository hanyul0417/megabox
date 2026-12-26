from sqlalchemy import Column, Integer, String

from app.core.config import CreatedAtMixin
from app.core.database import Base


class UsherMovie(CreatedAtMixin, Base):
    """어셔 스케줄: 영화별 마이너스 시간 (퇴장시간 몇 분 전에 문을 여는지)"""

    __tablename__ = "usher_movie"

    id = Column(Integer, primary_key=True)
    # 이름이 조금이라도 다르면 다른 영화로 본다 (_bin)
    title = Column(
        String(200, collation="utf8mb4_bin"), nullable=False, unique=True, comment="영화명"
    )
    minutes = Column(Integer, nullable=False, comment="마이너스 시간(분)")
