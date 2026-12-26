import unicodedata
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.modules.auth.models import User
from app.modules.files.models import SharedFile, SharedFolder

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


def _get_folder(db: Session, folder_id: int) -> SharedFolder:
    folder = db.get(SharedFolder, folder_id)
    if not folder:
        raise HTTPException(404, "폴더를 찾을 수 없습니다.")
    return folder


def upload_file(
    db: Session, user: User, file: UploadFile, description: str, folder_id: int | None
) -> SharedFile:
    if folder_id is not None:
        _get_folder(db, folder_id)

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
            folder_id=folder_id,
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


def move_files(db: Session, file_ids: list[int], folder_id: int | None) -> None:
    """파일들을 폴더로 이동 (folder_id=None 이면 미분류로)"""
    if folder_id is not None:
        _get_folder(db, folder_id)
    db.query(SharedFile).filter(SharedFile.id.in_(file_ids)).update(
        {SharedFile.folder_id: folder_id}, synchronize_session=False
    )
    db.commit()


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


# 폴더 -----
def _save_folder(db: Session, folder: SharedFolder) -> SharedFolder:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "같은 이름의 폴더가 이미 있습니다.")
    db.refresh(folder)
    return folder


def list_folders(db: Session) -> list[SharedFolder]:
    return db.query(SharedFolder).order_by(SharedFolder.name).all()


def create_folder(db: Session, name: str) -> SharedFolder:
    folder = SharedFolder(name=unicodedata.normalize("NFC", name))
    db.add(folder)
    return _save_folder(db, folder)


def rename_folder(db: Session, folder_id: int, name: str) -> SharedFolder:
    folder = _get_folder(db, folder_id)
    folder.name = unicodedata.normalize("NFC", name)
    return _save_folder(db, folder)


def delete_folder(
    db: Session, folder_id: int, delete_files: bool = False, expected_files: int | None = None
) -> None:
    """
    폴더 삭제
    - delete_files=False: 안의 파일은 미분류로 옮긴다
    - delete_files=True: 안의 파일도 영구 삭제한다.
      사용자가 확인한 파일 수(expected_files)와 다르면 그 사이 바뀐 것이므로 중단한다
    """
    folder = _get_folder(db, folder_id)
    files = db.query(SharedFile).filter(SharedFile.folder_id == folder_id).all()
    if delete_files and len(files) != expected_files:
        raise HTTPException(409, "폴더 안의 파일이 바뀌었습니다. 다시 확인해 주세요.")

    paths = [_file_dir() / item.filename for item in files] if delete_files else []
    for item in files:
        if delete_files:
            db.delete(item)
        else:
            item.folder_id = None
    db.flush()
    db.delete(folder)
    db.commit()

    for path in paths:
        path.unlink(missing_ok=True)
