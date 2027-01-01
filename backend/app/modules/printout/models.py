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


class MovieDuration(CreatedAtMixin, Base):
    """엑셀의 퇴장시간이 실제와 다른 영화의 상영시간. 마이너스 시간(usher_movie)과는 별개다"""

    __tablename__ = "printout_movie_duration"

    id = Column(Integer, primary_key=True)
    title = Column(
        String(200, collation="utf8mb4_bin"), nullable=False, unique=True, comment="영화명"
    )
    minutes = Column(Integer, nullable=False, comment="입장부터 퇴장까지 실제 시간(분)")
