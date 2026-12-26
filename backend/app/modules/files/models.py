from sqlalchemy import BigInteger, Column, ForeignKey, Integer, String

from app.core.config import CreatedAtMixin
from app.core.database import Base


class SharedFile(CreatedAtMixin, Base):
    """관리자 자료실 파일"""

    __tablename__ = "shared_file"

    id = Column(Integer, primary_key=True, index=True)
    uploader_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        comment="업로더 id",
    )
    filename = Column(String(255), nullable=False, comment="서버 저장 파일명")
    original_filename = Column(String(255), nullable=False, comment="원본 파일명")
    file_size = Column(BigInteger, nullable=False, default=0, comment="파일 크기(bytes)")
    description = Column(String(500), nullable=True, comment="파일 설명")
