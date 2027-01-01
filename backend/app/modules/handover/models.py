from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    true,
)
from sqlalchemy.orm import relationship

from app.core.config import CreatedAtMixin
from app.core.database import Base


class HandoverNote(CreatedAtMixin, Base):
    """관리자 인수인계"""

    __tablename__ = "handover_note"

    id = Column(Integer, primary_key=True)
    handover_date = Column(Date, nullable=False, index=True, comment="인수인계 날짜")
    author_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        comment="작성자 id (계정이 삭제되면 NULL)",
    )
    # 계정이 삭제되어도 누가 썼는지 남도록 작성 당시 이름을 저장한다
    author_name = Column(String(20), nullable=False, comment="작성자 이름")
    content = Column(Text, nullable=False, comment="내용")
    # 파트를 삭제해도 글에는 남도록 이름을 저장한다
    part = Column(String(20), nullable=True, comment="파트 이름 (NULL=파트가 생기기 전의 글)")
    confirm_all = Column(
        Boolean,
        nullable=False,
        default=True,
        server_default=true(),
        comment="관리자 전체가 확인 (FALSE=지정한 사람만)",
    )
    is_important = Column(Boolean, nullable=False, default=False, comment="중요 표시")
    completed_at = Column(DateTime, nullable=True, comment="처리 완료 시각 (NULL=미완료)")
    completed_by_name = Column(String(20), nullable=True, comment="완료 처리한 관리자 이름")
    edited_at = Column(DateTime, nullable=True, comment="마지막 수정 시각")

    comments = relationship(
        "HandoverComment",
        order_by="HandoverComment.id",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    reads = relationship(
        "HandoverRead",
        order_by="HandoverRead.id",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    confirmers = relationship(
        "HandoverConfirmer",
        order_by="HandoverConfirmer.user_id",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class HandoverConfirmer(Base):
    """인수인계를 확인하도록 지정된 관리자 (전체 확인이면 행이 없다)"""

    __tablename__ = "handover_confirmer"

    note_id = Column(
        Integer,
        ForeignKey("handover_note.id", ondelete="CASCADE"),
        primary_key=True,
        autoincrement=False,
    )
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
        autoincrement=False,
    )


class HandoverPart(CreatedAtMixin, Base):
    """관리자가 추가한 파트 (기본 파트는 services.DEFAULT_PARTS)"""

    __tablename__ = "handover_part"

    id = Column(Integer, primary_key=True)
    name = Column(String(20), nullable=False, unique=True, comment="파트 이름")


class HandoverColor(Base):
    """관리자가 직접 고른 인수인계 표시 색상 (행이 없으면 화면의 기본 색 사용)"""

    __tablename__ = "handover_color"

    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
        autoincrement=False,
    )
    color = Column(String(7), nullable=False, comment="#rrggbb")


class HandoverComment(CreatedAtMixin, Base):
    """인수인계 댓글"""

    __tablename__ = "handover_comment"

    id = Column(Integer, primary_key=True)
    note_id = Column(
        Integer, ForeignKey("handover_note.id", ondelete="CASCADE"), nullable=False, index=True
    )
    author_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    author_name = Column(String(20), nullable=False, comment="작성자 이름")
    content = Column(String(1000), nullable=False, comment="내용")
    edited_at = Column(DateTime, nullable=True, comment="마지막 수정 시각")


class HandoverRead(CreatedAtMixin, Base):
    """인수인계 확인 기록 (확인 버튼을 누른 관리자)"""

    __tablename__ = "handover_read"
    __table_args__ = (UniqueConstraint("note_id", "user_id", name="uq_handover_read"),)

    id = Column(Integer, primary_key=True)
    note_id = Column(
        Integer, ForeignKey("handover_note.id", ondelete="CASCADE"), nullable=False
    )
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
