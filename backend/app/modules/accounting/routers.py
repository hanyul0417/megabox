from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_admin
from app.modules.accounting import services
from app.modules.accounting.schemas import (
    DistributorRequest,
    DistributorResponse,
    DistributorUploadResponse,
)
from app.modules.concession.excel import XLSX_MEDIA_TYPE, build_sheet

# 경리는 모든 기능이 관리자 전용
router = APIRouter(dependencies=[Depends(require_admin)])


@router.get("/distributors", response_model=list[DistributorResponse], summary="배급사 목록")
def list_distributors(db: Session = Depends(get_db)):
    return services.list_distributors(db)


@router.post(
    "/distributors",
    response_model=DistributorResponse,
    status_code=status.HTTP_201_CREATED,
    summary="배급사 추가",
)
def create_distributor(body: DistributorRequest, db: Session = Depends(get_db)):
    return services.create_distributor(db, body)


@router.get("/distributors/template", summary="배급사 대량등록 양식")
def download_template():
    contents = build_sheet(
        ["업체명", "은행", "계좌번호", "부금담당자", "이메일", "연락처"],
        [],
        [32, 16, 26, 18, 32, 20],
    )
    filename = quote("배급사 등록 양식.xlsx")
    return Response(
        contents,
        media_type=XLSX_MEDIA_TYPE,
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{filename}"},
    )


@router.post(
    "/distributors/upload", response_model=DistributorUploadResponse, summary="배급사 대량등록"
)
def upload_distributors(file: UploadFile = File(...), db: Session = Depends(get_db)):
    return services.upload_distributors(db, file)


@router.put(
    "/distributors/{distributor_id}", response_model=DistributorResponse, summary="배급사 수정"
)
def update_distributor(
    distributor_id: int, body: DistributorRequest, db: Session = Depends(get_db)
):
    return services.update_distributor(db, distributor_id, body)


@router.delete(
    "/distributors/{distributor_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="배급사 삭제",
)
def delete_distributor(distributor_id: int, db: Session = Depends(get_db)):
    services.delete_distributor(db, distributor_id)
