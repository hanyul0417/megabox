from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.modules.auth.models import User
from app.modules.lostfound import services
from app.modules.lostfound.schemas import (
    FoundItemRequest,
    FoundItemResponse,
    LostReportRequest,
    LostReportResponse,
    ResolveRequest,
    ReturnRequest,
    StaffResponse,
)
from app.utils.permission_utils import is_admin, is_system


def require_system_or_admin(user: User = Depends(get_current_user)) -> User:
    """고객 연락처가 있어 출퇴근 화면(system 계정)과 관리자만 쓴다"""
    if not (is_system(user) or is_admin(user)):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "접근 권한이 없습니다.")
    return user


router = APIRouter(dependencies=[Depends(require_system_or_admin)])

NO_CONTENT = status.HTTP_204_NO_CONTENT
Keyword = Query("", max_length=50)


@router.get("/staff", response_model=list[StaffResponse], summary="습득자·전달자 후보 (미화 제외)")
def list_staff(db: Session = Depends(get_db)):
    return services.list_staff(db)


@router.get("/found", response_model=list[FoundItemResponse], summary="습득물 목록")
def list_found(done: bool = False, q: str = Keyword, db: Session = Depends(get_db)):
    return services.list_found(db, done, q)


@router.post(
    "/found",
    response_model=FoundItemResponse,
    status_code=status.HTTP_201_CREATED,
    summary="습득물 등록 (접수번호 발급)",
)
def create_found(body: FoundItemRequest, db: Session = Depends(get_db)):
    return services.create_found(db, body)


@router.put("/found/{item_id}", status_code=NO_CONTENT, summary="습득물 수정")
def update_found(item_id: int, body: FoundItemRequest, db: Session = Depends(get_db)):
    services.update_found(db, item_id, body)


@router.delete("/found/{item_id}", status_code=NO_CONTENT, summary="습득물 삭제")
def delete_found(item_id: int, db: Session = Depends(get_db)):
    services.delete_found(db, item_id)


@router.post("/found/{item_id}/return", status_code=NO_CONTENT, summary="고객에게 전달")
def return_found(item_id: int, body: ReturnRequest, db: Session = Depends(get_db)):
    services.return_found(db, item_id, body)


@router.delete("/found/{item_id}/return", status_code=NO_CONTENT, summary="전달 취소")
def cancel_return(item_id: int, db: Session = Depends(get_db)):
    services.cancel_return(db, item_id)


@router.get("/reports", response_model=list[LostReportResponse], summary="분실 접수 목록")
def list_reports(done: bool = False, q: str = Keyword, db: Session = Depends(get_db)):
    return services.list_reports(db, done, q)


@router.post("/reports", status_code=NO_CONTENT, summary="분실 접수")
def create_report(body: LostReportRequest, db: Session = Depends(get_db)):
    services.create_report(db, body)


@router.put("/reports/{report_id}", status_code=NO_CONTENT, summary="분실 접수 수정")
def update_report(report_id: int, body: LostReportRequest, db: Session = Depends(get_db)):
    services.update_report(db, report_id, body)


@router.put("/reports/{report_id}/resolved", status_code=NO_CONTENT, summary="처리 완료 / 취소")
def resolve_report(report_id: int, body: ResolveRequest, db: Session = Depends(get_db)):
    services.resolve_report(db, report_id, body.resolved)


@router.delete("/reports/{report_id}", status_code=NO_CONTENT, summary="분실 접수 삭제")
def delete_report(report_id: int, db: Session = Depends(get_db)):
    services.delete_report(db, report_id)
