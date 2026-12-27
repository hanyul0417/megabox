from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user, require_admin
from app.modules.auth.models import User
from app.modules.contract import services
from app.modules.contract.schemas import (
    ContractRequest,
    ContractResponse,
    LinkResponse,
    MyContractResponse,
    OptionsResponse,
    PasswordRequest,
    ResignationRequest,
    SealRequest,
    SealResponse,
    SignDocumentResponse,
    SignPageResponse,
    SignRequest,
    SignaturesResponse,
)

# 계약서의 사업주 정보가 안산중앙 기준이라 다른 지점에서는 막는다
AVAILABLE_STORE = "안산중앙"


def require_available_store() -> None:
    if settings.STORE_NAME != AVAILABLE_STORE:
        raise HTTPException(403, "사용할 수 없는 기능입니다.")


router = APIRouter(dependencies=[Depends(require_available_store)])


def _pdf_response(result: tuple[bytes, str]) -> Response:
    pdf, filename = result
    return Response(
        pdf,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"inline; filename*=UTF-8''{quote(filename)}",
            "Cache-Control": "private, no-store",
        },
    )


# ── 링크로 서명 (로그인 불필요) ───────────────────────────────────────────


@router.get("/sign/{token}", response_model=SignPageResponse, summary="서명 링크 상태")
def get_sign_page(token: str, db: Session = Depends(get_db)):
    return services.get_sign_page(db, token)


@router.post(
    "/sign/{token}/open", response_model=SignDocumentResponse, summary="비밀번호로 계약서 열기"
)
def open_contract(token: str, body: PasswordRequest, db: Session = Depends(get_db)):
    return services.open_contract(db, token, body.password)


@router.post("/sign/{token}", response_model=SignDocumentResponse, summary="계약서 서명")
def sign_contract(
    token: str, body: SignRequest, request: Request, db: Session = Depends(get_db)
):
    return services.sign_contract(db, token, body, request)


@router.get("/sign/{token}/pdf", summary="서명한 계약서 PDF (30분 동안 쓸 수 있는 주소)")
def get_link_pdf(token: str, expires: int, key: str, db: Session = Depends(get_db)):
    return _pdf_response(services.get_link_pdf(db, token, expires, key))


# ── 직원 본인 ─────────────────────────────────────────────────────────────


@router.get("/me", response_model=list[MyContractResponse], summary="내 근로계약서")
def list_mine(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return services.list_mine(db, user)


@router.get("/me/{contract_id}/pdf", summary="내 근로계약서 PDF")
def get_my_pdf(
    contract_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    return _pdf_response(services.get_my_pdf(db, user, contract_id))


# ── 관리자 ────────────────────────────────────────────────────────────────


@router.get("/seal", response_model=SealResponse | None, summary="회사 도장")
def get_seal(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return services.get_seal(db)


@router.put("/seal", response_model=SealResponse, summary="회사 도장 등록·변경")
def save_seal(
    body: SealRequest, db: Session = Depends(get_db), admin: User = Depends(require_admin)
):
    return services.save_seal(db, admin, body.image)


@router.get("/options", response_model=OptionsResponse, summary="작성에 필요한 직원·최저시급")
def get_options(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return services.get_options(db)


@router.get("/", response_model=list[ContractResponse], summary="근로계약서 목록")
def list_contracts(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return services.list_contracts(db)


@router.post(
    "/",
    response_model=LinkResponse,
    status_code=status.HTTP_201_CREATED,
    summary="근로계약서 작성 (링크·비밀번호 발급)",
)
def create_contract(
    body: ContractRequest, db: Session = Depends(get_db), admin: User = Depends(require_admin)
):
    return services.create_contract(db, admin, body)


@router.post(
    "/resignations",
    response_model=LinkResponse,
    status_code=status.HTTP_201_CREATED,
    summary="사직서 작성 요청 (링크·비밀번호 발급)",
)
def create_resignation(
    body: ResignationRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return services.create_resignation(db, admin, body.user_id)


@router.post("/{contract_id}/link", response_model=LinkResponse, summary="링크 다시 만들기")
def reissue_link(
    contract_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    return services.reissue_link(db, contract_id)


@router.post(
    "/{contract_id}/cancel", status_code=status.HTTP_204_NO_CONTENT, summary="계약서 취소"
)
def cancel_contract(
    contract_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    services.cancel_contract(db, contract_id)


@router.delete(
    "/{contract_id}", status_code=status.HTTP_204_NO_CONTENT, summary="근로계약서 삭제"
)
def delete_contract(
    contract_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)
):
    services.delete_contract(db, admin, contract_id)


@router.get(
    "/{contract_id}/signatures",
    response_model=SignaturesResponse,
    summary="계약서에 찍힌 도장과 서명",
)
def get_signatures(
    contract_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    return services.get_signatures(db, contract_id)


@router.get("/{contract_id}/pdf", summary="근로계약서 PDF")
def get_pdf(contract_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return _pdf_response(services.get_pdf(db, contract_id))
