from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.modules.auth.models import PositionEnum, User
from app.modules.files import services
from app.modules.files.schemas import SharedFileResponse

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
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
):
    return services.upload_file(db, user, file, description)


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
