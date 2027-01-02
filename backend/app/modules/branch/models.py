"""지점 간 개발의뢰와 채팅 (공용 DB)

직원 계정은 지점 DB 에 있어 외래 키로 이을 수 없다. 지점과 직원 id 를 함께 저장하고 이름은 글에 남긴다.
"""
from sqlalchemy import (
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    LargeBinary,
    String,
    Text,
)
from sqlalchemy.dialects.mysql import MEDIUMBLOB
from sqlalchemy.orm import deferred, relationship

from app.core.config import CreatedAtMixin
from app.core.shared_database import SharedBase

# 지점 채팅의 thread_id. 개발의뢰의 댓글은 의뢰 id 를 쓴다
LOBBY = 0


class DevRequest(CreatedAtMixin, SharedBase):
    __tablename__ = "dev_request"

    id = Column(Integer, primary_key=True)
    branch = Column(String(20), nullable=False, comment="의뢰한 지점 (STORE_NAME)")
    author_id = Column(Integer, nullable=False, comment="의뢰한 지점 DB 의 users.id")
    author_name = Column(String(20), nullable=False)
    title = Column(String(100), nullable=False)
    kind = Column(String(10), nullable=False, comment="feature / change / bug")
    screen = Column(String(100), nullable=False, default="", comment="관련 화면")
    content = Column(Text, nullable=False)
    urgency = Column(String(10), nullable=False, comment="low / normal / urgent")
    desired_date = Column(Date, nullable=True, comment="희망 날짜")
    status = Column(String(10), nullable=False, default="received")
    status_reason = Column(String(500), nullable=False, default="", comment="보류·반려 사유")
    due_date = Column(Date, nullable=True, comment="완료 예정일")

    files = relationship("BranchFile", order_by="BranchFile.id", viewonly=True)


class BranchMessage(CreatedAtMixin, SharedBase):
    __tablename__ = "branch_message"
    __table_args__ = (Index("ix_branch_message_thread", "thread_id", "id"),)

    id = Column(Integer, primary_key=True)
    thread_id = Column(Integer, nullable=False, comment="0=지점 채팅, 그 외 dev_request.id 의 댓글")
    kind = Column(String(10), nullable=False, default="text", comment="text / file / status")
    branch = Column(String(20), nullable=False)
    sender_id = Column(Integer, nullable=False)
    sender_name = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    deleted_at = Column(DateTime, nullable=True)

    file = relationship("BranchFile", uselist=False, viewonly=True)


class BranchFile(CreatedAtMixin, SharedBase):
    """의뢰서나 메시지의 첨부파일. 지점마다 업로드 폴더가 달라 DB 에 저장한다"""

    __tablename__ = "branch_file"

    id = Column(Integer, primary_key=True)
    request_id = Column(
        Integer, ForeignKey("dev_request.id", ondelete="CASCADE"), nullable=True, index=True
    )
    message_id = Column(
        Integer, ForeignKey("branch_message.id", ondelete="CASCADE"), nullable=True, index=True
    )
    filename = Column(String(255), nullable=False)
    content_type = Column(String(100), nullable=False)
    size = Column(Integer, nullable=False)
    data = deferred(Column(LargeBinary().with_variant(MEDIUMBLOB, "mysql"), nullable=False))


class BranchRead(SharedBase):
    """대화마다 마지막으로 읽은 메시지"""

    __tablename__ = "branch_read"

    branch = Column(String(20), primary_key=True)
    user_id = Column(Integer, primary_key=True, autoincrement=False)
    thread_id = Column(Integer, primary_key=True, autoincrement=False)
    last_message_id = Column(Integer, nullable=False)


class BranchNotice(CreatedAtMixin, SharedBase):
    """상대 지점에 보낼 알림. 받는 지점 서버가 자기 관리자에게 전달하고 지운다"""

    __tablename__ = "branch_notice"

    id = Column(Integer, primary_key=True)
    target_branch = Column(String(20), nullable=False, index=True)
    title = Column(String(150), nullable=False)
    body = Column(String(500), nullable=False)
    link = Column(String(200), nullable=False)
    message_id = Column(Integer, nullable=True, comment="새 메시지 알림이면 메시지 id")
