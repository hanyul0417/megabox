from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Query, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_admin
from app.core.shared_database import get_shared_db
from app.modules.auth.models import User
from app.modules.branch import services
from app.modules.branch.schemas import (
    DevRequestBody,
    DevRequestResponse,
    MessageBody,
    MessageListResponse,
    ReadBody,
    StatusBody,
    UnreadResponse,
)

# 모든 API 는 관리자 전용
router = APIRouter(dependencies=[Depends(require_admin)])

NO_CONTENT = status.HTTP_204_NO_CONTENT


@router.get("/unread", response_model=UnreadResponse, summary="확인할 의뢰와 읽지 않은 채팅 수")
def get_unread(sdb: Session = Depends(get_shared_db), user: User = Depends(require_admin)):
    return services.get_unread(sdb, user)


# 개발의뢰 -----
@router.get("/requests", response_model=list[DevRequestResponse], summary="개발의뢰 목록")
def list_requests(
    closed: bool = Query(False, description="완료·반려된 의뢰"),
    sdb: Session = Depends(get_shared_db),
    user: User = Depends(require_admin),
):
    return services.list_requests(sdb, user, closed)


@router.post("/requests", response_model=DevRequestResponse, status_code=201, summary="의뢰 등록")
def create_request(
    body: DevRequestBody,
    sdb: Session = Depends(get_shared_db),
    user: User = Depends(require_admin),
):
    return services.create_request(sdb, user, body)


@router.get("/requests/{request_id}", response_model=DevRequestResponse, summary="의뢰 상세")
def get_request(
    request_id: int, sdb: Session = Depends(get_shared_db), user: User = Depends(require_admin)
):
    return services.get_request(sdb, user, request_id)


@router.put("/requests/{request_id}", response_model=DevRequestResponse, summary="의뢰 수정")
def update_request(
    request_id: int,
    body: DevRequestBody,
    sdb: Session = Depends(get_shared_db),
    user: User = Depends(require_admin),
):
    return services.update_request(sdb, user, request_id, body)


@router.delete("/requests/{request_id}", status_code=NO_CONTENT, summary="의뢰 삭제")
def delete_request(
    request_id: int, sdb: Session = Depends(get_shared_db), user: User = Depends(require_admin)
):
    services.delete_request(sdb, user, request_id)


@router.patch(
    "/requests/{request_id}/status",
    response_model=DevRequestResponse,
    summary="의뢰 상태 변경 (개발 지점)",
)
def change_status(
    request_id: int,
    body: StatusBody,
    sdb: Session = Depends(get_shared_db),
    user: User = Depends(require_admin),
):
    return services.change_status(sdb, user, request_id, body)


@router.post("/requests/{request_id}/files", status_code=NO_CONTENT, summary="의뢰 파일 첨부")
def add_request_file(
    request_id: int,
    file: UploadFile = File(...),
    sdb: Session = Depends(get_shared_db),
    user: User = Depends(require_admin),
):
    services.add_request_file(sdb, user, request_id, file)


@router.delete(
    "/requests/{request_id}/files/{file_id}", status_code=NO_CONTENT, summary="의뢰 파일 삭제"
)
def delete_request_file(
    request_id: int,
    file_id: int,
    sdb: Session = Depends(get_shared_db),
    user: User = Depends(require_admin),
):
    services.delete_request_file(sdb, user, request_id, file_id)


@router.get("/files/{file_id}", summary="첨부파일 내려받기")
def download_file(file_id: int, sdb: Session = Depends(get_shared_db)):
    file = services.get_file(sdb, file_id)
    is_image = file.content_type in services.IMAGE_TYPES
    return Response(
        content=file.data,
        media_type=file.content_type if is_image else "application/octet-stream",
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{quote(file.filename)}",
            "X-Content-Type-Options": "nosniff",
        },
    )


# 댓글과 채팅 (thread_id 0 = 지점 채팅, 그 외 = 의뢰 id 의 댓글) -----
@router.get(
    "/threads/{thread_id}/messages", response_model=MessageListResponse, summary="최근 메시지"
)
def list_messages(
    thread_id: int,
    limit: int = Query(50, ge=1, le=1000),
    sdb: Session = Depends(get_shared_db),
    user: User = Depends(require_admin),
):
    return services.list_messages(sdb, user, thread_id, limit)


@router.post("/threads/{thread_id}/messages", status_code=NO_CONTENT, summary="메시지 보내기")
def send_message(
    thread_id: int,
    body: MessageBody,
    sdb: Session = Depends(get_shared_db),
    user: User = Depends(require_admin),
):
    services.send_message(sdb, user, thread_id, body.content)


@router.post("/threads/{thread_id}/files", status_code=NO_CONTENT, summary="파일 보내기")
def send_file(
    thread_id: int,
    file: UploadFile = File(...),
    sdb: Session = Depends(get_shared_db),
    user: User = Depends(require_admin),
):
    services.send_message(sdb, user, thread_id, "", file)


@router.post("/threads/{thread_id}/read", status_code=NO_CONTENT, summary="읽음 처리")
def mark_read(
    thread_id: int,
    body: ReadBody,
    db: Session = Depends(get_db),
    sdb: Session = Depends(get_shared_db),
    user: User = Depends(require_admin),
):
    services.mark_read(db, sdb, user, thread_id, body.message_id)


@router.delete("/messages/{message_id}", status_code=NO_CONTENT, summary="메시지 삭제")
def delete_message(
    message_id: int, sdb: Session = Depends(get_shared_db), user: User = Depends(require_admin)
):
    services.delete_message(sdb, user, message_id)
