"""지점 간 개발의뢰와 채팅 (공용 DB)

직원 계정은 지점 DB 에 있어 외래 키로 이을 수 없다. 지점과 직원 id 를 함께 저장하고 이름은 글에 남긴다.
"""
from sqlalchemy import (
    Boolean,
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

# 메시지의 thread_id: 0=전체 채팅, 양수=개발의뢰 id 의 댓글, 음수=1:1 채팅방 id (-branch_room.id)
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
    thread_id = Column(Integer, nullable=False, comment="0=전체 채팅, 양수=dev_request.id, 음수=-branch_room.id")
    kind = Column(String(10), nullable=False, default="text", comment="text / file / status")
    branch = Column(String(20), nullable=False)
    sender_id = Column(Integer, nullable=False)
    sender_name = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    deleted_at = Column(DateTime, nullable=True)

    file = relationship("BranchFile", uselist=False, viewonly=True)


class BranchMember(SharedBase):
    """지점 관리자 명단. 지점 서버가 자기 관리자를 올려 두고, 상대 지점에서 대화 상대를 고를 때 쓴다"""

    __tablename__ = "branch_member"

    branch = Column(String(20), primary_key=True)
    user_id = Column(Integer, primary_key=True, autoincrement=False)
    name = Column(String(20), nullable=False)
    gender = Column(String(5), nullable=True, comment="남 / 여 (기본 프로필 아이콘)")
    is_active = Column(Boolean, nullable=False, default=True)
    # 프로필 사진은 그 지점 서버에만 있어 상대 지점에서도 볼 수 있게 복사해 둔다
    photo = Column(String(255), nullable=True, index=True, comment="사진 파일명 (NULL=없음)")
    photo_data = deferred(Column(LargeBinary().with_variant(MEDIUMBLOB, "mysql"), nullable=True))


class BranchRoom(CreatedAtMixin, SharedBase):
    """다른 지점 관리자와의 1:1 채팅방"""

    __tablename__ = "branch_room"

    id = Column(Integer, primary_key=True)
    # 같은 두 사람의 방이 두 개 생기지 않게 한다 ('안산중앙:1|진천:2')
    direct_key = Column(String(80), nullable=False, unique=True)


class BranchRoomMember(SharedBase):
    __tablename__ = "branch_room_member"

    room_id = Column(Integer, ForeignKey("branch_room.id", ondelete="CASCADE"), primary_key=True)
    branch = Column(String(20), primary_key=True)
    user_id = Column(Integer, primary_key=True, autoincrement=False)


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
