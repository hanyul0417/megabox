from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)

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
    # 경리 > 배급사와 이름으로 연결한다. 등록되지 않은 이름도 적을 수 있다
    distributor = Column(
        String(100), nullable=False, default="", server_default="", comment="배급사 이름"
    )
    settlement = Column(
        String(10),
        nullable=False,
        default="",
        server_default="",
        comment="monthly / weekly (빈 값=배급사 설정을 따름)",
    )
    settlement_day = Column(
        Integer,
        nullable=False,
        default=0,
        server_default="0",
        comment="주정산 시작 요일 0=월 ~ 6=일 (settlement 가 weekly 일 때만 사용)",
    )
    ended_on = Column(Date, nullable=True, comment="마지막 상영일 (NULL=상영 중·예정)")


class FilmSettlement(CreatedAtMixin, Base):
    """주정산을 마친 주. 줄이 있으면 완료"""

    __tablename__ = "film_settlement"
    __table_args__ = (UniqueConstraint("film_id", "week_start", name="uq_film_settlement_week"),)

    id = Column(Integer, primary_key=True)
    film_id = Column(Integer, ForeignKey("film.id", ondelete="CASCADE"), nullable=False)
    week_start = Column(Date, nullable=False, comment="정산한 주의 첫날")
