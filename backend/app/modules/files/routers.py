from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.modules.auth.models import PositionEnum, User
from app.modules.files import services
from app.modules.files.schemas import (
    MoveFilesRequest,
    SharedFileResponse,
    SharedFolderRequest,
    SharedFolderResponse,
)

router = APIRouter()


def require_admin(user: User = Depends(get_current_user)) -> User:
    """관리자 전용 — get_current_admin 과 달리 키오스크(system) 계정도 차단"""
    if user.position != PositionEnum.admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "관리자만 이용할 수 있습니다.")
    return user


@router.get("/", response_model=list[SharedFileResponse], summary="자료실 파일 목록")
def list_files(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return services.list_files(db)


@router.post(
    "/",
    response_model=SharedFileResponse,
    status_code=status.HTTP_201_CREATED,
    summary="자료실 파일 업로드",
)
def upload_file(
    file: UploadFile = File(...),
    description: str = Form("", max_length=services.MAX_DESCRIPTION_LENGTH),
    folder_id: Optional[int] = Form(None),
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
):
    return services.upload_file(db, user, file, description, folder_id)


@router.patch("/move", status_code=status.HTTP_204_NO_CONTENT, summary="자료실 파일 이동")
def move_files(
    body: MoveFilesRequest, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    services.move_files(db, body.file_ids, body.folder_id)


@router.get("/folders", response_model=list[SharedFolderResponse], summary="자료실 폴더 목록")
def list_folders(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return services.list_folders(db)


@router.post(
    "/folders",
    response_model=SharedFolderResponse,
    status_code=status.HTTP_201_CREATED,
    summary="자료실 폴더 생성",
)
def create_folder(
    body: SharedFolderRequest, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    return services.create_folder(db, body.name)


@router.patch(
    "/folders/{folder_id}", response_model=SharedFolderResponse, summary="자료실 폴더 이름 변경"
)
def rename_folder(
    folder_id: int,
    body: SharedFolderRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    return services.rename_folder(db, folder_id, body.name)


@router.delete(
    "/folders/{folder_id}", status_code=status.HTTP_204_NO_CONTENT, summary="자료실 폴더 삭제"
)
def delete_folder(
    folder_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    services.delete_folder(db, folder_id)


@router.get("/{file_id}/download", summary="자료실 파일 다운로드")
def download_file(
    file_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    path, original_filename = services.get_download(db, file_id)
    return FileResponse(
        path,
        media_type="application/octet-stream",
        filename=original_filename,
        headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store"},
    )


@router.delete("/{file_id}", status_code=status.HTTP_204_NO_CONTENT, summary="자료실 파일 삭제")
def delete_file(
    file_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    services.delete_file(db, file_id)
