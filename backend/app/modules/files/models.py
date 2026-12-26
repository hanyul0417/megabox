from sqlalchemy import BigInteger, Column, ForeignKey, Integer, String

from app.core.config import CreatedAtMixin
from app.core.database import Base


class SharedFolder(CreatedAtMixin, Base):
    """관리자 자료실 폴더 (1단계)"""

    __tablename__ = "shared_folder"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), nullable=False, unique=True, comment="폴더 이름")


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
    folder_id = Column(
        Integer,
        ForeignKey("shared_folder.id", ondelete="SET NULL", name="fk_shared_file_folder"),
        nullable=True,
        comment="폴더 id (NULL=미분류)",
    )
    filename = Column(String(255), nullable=False, comment="서버 저장 파일명")
    original_filename = Column(String(255), nullable=False, comment="원본 파일명")
    file_size = Column(BigInteger, nullable=False, default=0, comment="파일 크기(bytes)")
    description = Column(String(500), nullable=True, comment="파일 설명")
