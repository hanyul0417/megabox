from datetime import date

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_admin
from app.modules.auth.models import User
from app.modules.handover import services
from app.modules.handover.schemas import (
    HandoverAdminResponse,
    HandoverColorRequest,
    HandoverCommentRequest,
    HandoverCommentResponse,
    HandoverCompleteRequest,
    HandoverDateRequest,
    HandoverNoteRequest,
    HandoverNoteResponse,
    HandoverPartRequest,
    HandoverPartResponse,
    HandoverReadRequest,
)

router = APIRouter()


@router.get("/", response_model=list[HandoverNoteResponse], summary="기간별 인수인계 목록")
def list_notes(
    start: date, end: date, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    return services.list_notes(db, start, end)


@router.get("/admins", response_model=list[HandoverAdminResponse], summary="관리자 목록")
def list_admins(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return services.list_admins_with_color(db)


@router.get("/parts", response_model=list[HandoverPartResponse], summary="파트 목록")
def list_parts(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return services.list_parts(db)


@router.post(
    "/parts",
    response_model=HandoverPartResponse,
    status_code=status.HTTP_201_CREATED,
    summary="파트 추가",
)
def create_part(
    body: HandoverPartRequest, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    return services.create_part(db, body.name)


@router.delete(
    "/parts/{part_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="파트 삭제 (추가한 파트만)",
)
def delete_part(part_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    services.delete_part(db, part_id)


@router.put("/my-color", status_code=status.HTTP_204_NO_CONTENT, summary="내 표시 색상 설정")
def set_my_color(
    body: HandoverColorRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
):
    services.set_color(db, user, body.color)


@router.post(
    "/",
    response_model=HandoverNoteResponse,
    status_code=status.HTTP_201_CREATED,
    summary="인수인계 작성",
)
def create_note(
    body: HandoverNoteRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
):
    return services.create_note(db, user, body)


@router.patch(
    "/comments/{comment_id}",
    response_model=HandoverCommentResponse,
    summary="댓글 수정 (작성자)",
)
def update_comment(
    comment_id: int,
    body: HandoverCommentRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
):
    return services.update_comment(db, user, comment_id, body.content)


@router.delete(
    "/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT, summary="댓글 삭제"
)
def delete_comment(
    comment_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    services.delete_comment(db, comment_id)


@router.patch(
    "/{note_id}", response_model=HandoverNoteResponse, summary="인수인계 수정 (작성자)"
)
def update_note(
    note_id: int,
    body: HandoverNoteRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
):
    return services.update_note(db, user, note_id, body)


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT, summary="인수인계 삭제")
def delete_note(note_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    services.delete_note(db, note_id)


@router.put(
    "/{note_id}/date", status_code=status.HTTP_204_NO_CONTENT, summary="날짜 변경 (관리자 전체)"
)
def set_date(
    note_id: int,
    body: HandoverDateRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    services.set_date(db, note_id, body.handover_date)


@router.put(
    "/{note_id}/complete", status_code=status.HTTP_204_NO_CONTENT, summary="처리 완료 설정"
)
def set_completed(
    note_id: int,
    body: HandoverCompleteRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
):
    services.set_completed(db, user, note_id, body.completed)


@router.put("/{note_id}/read", status_code=status.HTTP_204_NO_CONTENT, summary="확인 표시 설정")
def set_read(
    note_id: int,
    body: HandoverReadRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
):
    services.set_read(db, user, note_id, body.read)


@router.post(
    "/{note_id}/comments",
    response_model=HandoverCommentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="댓글 작성",
)
def create_comment(
    note_id: int,
    body: HandoverCommentRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
):
    return services.create_comment(db, user, note_id, body.content)
