from sqlalchemy import JSON, Boolean, Column, Date, DateTime, Integer, String

from app.core.config import CreatedAtMixin
from app.core.database import Base


class Film(CreatedAtMixin, Base):
    """공용 > 영화목록: 입고된 영화 파일과 상영관 전송 현황"""

    __tablename__ = "film"

    id = Column(Integer, primary_key=True)
    release_date = Column(Date, nullable=True, comment="개봉일 (NULL=미정)")
    title = Column(String(200), nullable=False, comment="영화명")
    file_title = Column(String(300), nullable=False, default="", comment="영화파일 제목")
    kind = Column(String(50), nullable=False, default="", comment="상영종류 (2D 자막)")
    rating = Column(String(20), nullable=False, default="", comment="관람등급")
    running_seconds = Column(Integer, nullable=True, comment="총시간(초)")
    ending_seconds = Column(Integer, nullable=True, comment="종료시간(초) - 엔딩크레딧 시작")
    # 확인용 메모. 어셔 스케줄의 마이너스 시간(usher_movie)과 연동하지 않는다
    minus_minutes = Column(Integer, nullable=True, comment="마이너스 시간(분) - 확인용")
    halls = Column(JSON, nullable=False, comment="전송된 상영관 번호 [1, 3]")
    sound = Column(String(50), nullable=False, default="5.0", comment="사운드 크기 (5.0)")
    screen_format = Column(String(10), nullable=False, default="", comment="scope / flat")
    cookie_count = Column(Integer, nullable=True, comment="쿠키 개수 (NULL=미확인, 0=없음)")
    has_kdm = Column(Boolean, nullable=False, default=False, comment="KDM 필요 여부")
    kdm_start = Column(DateTime, nullable=True, comment="KDM 시작 (KST)")
    kdm_end = Column(DateTime, nullable=True, comment="KDM 만료 (KST)")
    memo = Column(String(1000), nullable=False, default="", comment="메모")
