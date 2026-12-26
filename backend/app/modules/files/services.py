import unicodedata
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.config import settings
from app.modules.auth.models import User
from app.modules.files.models import SharedFile

# nginx client_max_body_size(20M) 보다 작게 유지할 것
MAX_FILE_SIZE = 15 * 1024 * 1024
MAX_DESCRIPTION_LENGTH = 500


def _file_dir() -> Path:
    # private/ 하위는 main.py 의 /uploads 정적 서빙에서 제외된다
    return Path(settings.UPLOAD_DIR) / "private" / "files"


def _clean_filename(name: str | None) -> str:
    """경로를 제거하고 macOS 의 자모 분리 한글을 합쳐서 반환 (최대 255자, 확장자 유지)"""
    base = unicodedata.normalize("NFC", (name or "").replace("\\", "/").split("/")[-1])
    base = "".join(ch for ch in base if ch.isprintable()).strip() or "file"
    suffix = Path(base).suffix[:20]
    return base if len(base) <= 255 else base[: 255 - len(suffix)] + suffix


def _get_file(db: Session, file_id: int) -> SharedFile:
    item = db.get(SharedFile, file_id)
    if not item:
        raise HTTPException(404, "파일을 찾을 수 없습니다.")
    return item


def list_files(db: Session) -> list[SharedFile]:
    return db.query(SharedFile).order_by(SharedFile.id.desc()).all()


def upload_file(db: Session, user: User, file: UploadFile, description: str) -> SharedFile:
    contents = file.file.read(MAX_FILE_SIZE + 1)
    if not contents:
        raise HTTPException(400, "빈 파일은 업로드할 수 없습니다.")
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(400, "파일 크기는 15MB 이하만 가능합니다.")

    filename = uuid.uuid4().hex
    save_dir = _file_dir()
    save_dir.mkdir(parents=True, exist_ok=True)
    save_path = save_dir / filename

    try:
        save_path.write_bytes(contents)
        item = SharedFile(
            uploader_id=user.id,
            filename=filename,
            original_filename=_clean_filename(file.filename),
            file_size=len(contents),
            description=description.strip() or None,
        )
        db.add(item)
        db.commit()
    except Exception:
        db.rollback()
        save_path.unlink(missing_ok=True)
        raise

    db.refresh(item)
    return item


def get_download(db: Session, file_id: int) -> tuple[Path, str]:
    item = _get_file(db, file_id)
    path = _file_dir() / item.filename
    if not path.is_file():
        raise HTTPException(404, "저장된 파일을 찾을 수 없습니다.")
    return path, item.original_filename


def delete_file(db: Session, file_id: int) -> None:
    item = _get_file(db, file_id)
    path = _file_dir() / item.filename
    db.delete(item)
    db.commit()
    path.unlink(missing_ok=True)
