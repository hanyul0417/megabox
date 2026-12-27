import hashlib
import hmac
import secrets
import time
from datetime import date, timedelta

from fastapi import HTTPException, Request
from sqlalchemy import and_, delete, or_, select
from sqlalchemy.orm import Session

from app.core.config import now_kst, settings
from app.modules.auth.models import PositionEnum, StatusEnum, User
from app.modules.auth.services import hash_password, verify_password
from app.modules.contract.document import build_document, build_resignation
from app.modules.contract.images import read_png, to_data_url
from app.modules.contract.models import CompanySeal, LaborContract
from app.modules.contract.pdf import build_pdf, build_resignation_pdf
from app.modules.contract.schemas import (
    ContractRequest,
    LinkResponse,
    OptionsResponse,
    SealResponse,
    SignDocumentResponse,
    SignPageResponse,
    SignRequest,
    SignaturesResponse,
    link_expiry,
)
from app.modules.wage.models import DefaultWage
from app.utils.audit import write_audit_log

LINK_DAYS = 7
MAX_FAILURES = 5
MIN_AGE = 18
DOWNLOAD_SECONDS = 30 * 60
RETENTION_YEARS = 3
UNSIGNED_RETENTION_DAYS = 30
SEAL_ID = 1


def _now():
    return now_kst().replace(tzinfo=None, microsecond=0)


def _years_before(today: date, years: int) -> date:
    try:
        return today.replace(year=today.year - years)
    except ValueError:  # 2월 29일
        return today.replace(year=today.year - years, day=28)


def _hash(value: str | bytes) -> str:
    return hashlib.sha256(value.encode() if isinstance(value, str) else value).hexdigest()


def get_status(contract: LaborContract) -> str:
    if contract.signed_at:
        return "signed"
    if contract.canceled_at:
        return "canceled"
    if contract.expires_at <= _now():
        return "expired"
    if contract.failed_count >= MAX_FAILURES:
        return "locked"
    return "opened" if contract.opened_at else "waiting"


# ── 회사 도장 ─────────────────────────────────────────────────────────────


def get_seal(db: Session) -> SealResponse | None:
    seal = db.get(CompanySeal, SEAL_ID)
    if not seal:
        return None
    return SealResponse(
        image=to_data_url(seal.image), updated_by=seal.updated_by, updated_at=seal.updated_at
    )


def save_seal(db: Session, admin: User, image: str) -> SealResponse:
    png = read_png(image)
    seal = db.get(CompanySeal, SEAL_ID) or CompanySeal(id=SEAL_ID)
    seal.image, seal.updated_by, seal.updated_at = png, admin.name, _now()
    db.add(seal)
    db.commit()
    return get_seal(db)


# ── 관리자 ────────────────────────────────────────────────────────────────


def _employees(db: Session):
    return db.scalars(
        select(User)
        .where(
            User.is_active.is_(True),
            User.deleted_at.is_(None),
            User.status == StatusEnum.approved,
            User.position != PositionEnum.system,
        )
        .order_by(User.name)
    ).all()


def get_options(db: Session) -> OptionsResponse:
    return OptionsResponse(
        employees=_employees(db),
        minimum_wages={row.year: row.wage for row in db.scalars(select(DefaultWage))},
    )


def _with_status(contract: LaborContract) -> LaborContract:
    contract.status = get_status(contract)
    return contract


def list_contracts(db: Session) -> list[LaborContract]:
    rows = db.scalars(select(LaborContract).order_by(LaborContract.id.desc())).all()
    return [_with_status(row) for row in rows]


def _get(db: Session, contract_id: int, lock: bool = False) -> LaborContract:
    contract = db.get(LaborContract, contract_id, with_for_update=lock)
    if not contract:
        raise HTTPException(404, "근로계약서를 찾을 수 없습니다.")
    return contract


def _issue_link(contract: LaborContract) -> LinkResponse:
    """새 링크와 비밀번호. 이전 링크는 바로 쓸 수 없게 된다"""
    token = secrets.token_urlsafe(24)
    password = f"{secrets.randbelow(10**6):06d}"
    contract.token_hash = _hash(token)
    contract.password_hash = hash_password(password)
    contract.failed_count = 0
    contract.expires_at = link_expiry(_now(), LINK_DAYS)
    return LinkResponse(
        kind=contract.kind,
        name=contract.name,
        token=token,
        password=password,
        expires_at=contract.expires_at,
    )


def create_contract(db: Session, admin: User, body: ContractRequest) -> LinkResponse:
    if body.birth_date > _years_before(_now().date(), MIN_AGE):
        raise HTTPException(400, "만 18세 미만은 전자 근로계약서를 만들 수 없습니다.")
    if body.user_id is not None:
        user = db.get(User, body.user_id)
        if not user or user.name != body.name:
            raise HTTPException(400, "직원 정보를 찾을 수 없습니다. 직원을 다시 선택해 주세요.")
    if body.kind == "full":
        minimum = db.scalar(
            select(DefaultWage.wage).where(DefaultWage.year == body.start_date.year)
        )
        if minimum and body.wage < minimum:
            raise HTTPException(
                400, f"{body.start_date.year}년 최저시급 {minimum:,}원보다 낮습니다."
            )
    seal = db.get(CompanySeal, SEAL_ID)
    if not seal:
        raise HTTPException(400, "회사 도장을 먼저 등록해 주세요.")

    contract = LaborContract(
        kind=body.kind,
        user_id=body.user_id,
        name=body.name,
        birth_date=body.birth_date,
        phone=body.phone,
        start_date=body.start_date,
        end_date=body.end_date,
        document=build_document(
            kind=body.kind,
            name=body.name,
            birth_date=body.birth_date,
            phone=body.phone,
            start_date=body.start_date,
            end_date=body.end_date,
            effective_date=body.effective_date,
            weekly_off=body.weekly_off,
            days=[
                {**day.model_dump(), "minutes": day.minutes}
                for day in sorted(body.days, key=lambda day: day.day)
            ],
            wage=body.wage if body.kind == "full" else None,
        ),
        seal=seal.image,
        created_by=admin.name,
    )
    link = _issue_link(contract)
    db.add(contract)
    db.commit()
    return link


def create_resignation(db: Session, admin: User, user_id: int) -> LinkResponse:
    user = db.get(User, user_id)
    if not user or user.deleted_at or user.position == PositionEnum.system:
        raise HTTPException(404, "직원 정보를 찾을 수 없습니다.")
    if not user.birth_date:
        raise HTTPException(400, "직원 관리에서 생년월일을 먼저 입력해 주세요.")
    contract = LaborContract(
        kind="resign",
        user_id=user.id,
        name=user.name,
        birth_date=user.birth_date,
        phone=user.phone or "",
        document=build_resignation(
            name=user.name,
            birth_date=user.birth_date,
            phone=user.phone or "",
            position=user.position.value,
            hire_date=user.hire_date,
        ),
        created_by=admin.name,
    )
    link = _issue_link(contract)
    db.add(contract)
    db.commit()
    return link


def reissue_link(db: Session, contract_id: int) -> LinkResponse:
    contract = _get(db, contract_id, lock=True)
    if contract.signed_at or contract.canceled_at:
        raise HTTPException(400, "서명이 끝났거나 취소한 계약서는 링크를 다시 만들 수 없습니다.")
    link = _issue_link(contract)
    db.commit()
    return link


def cancel_contract(db: Session, contract_id: int) -> None:
    contract = _get(db, contract_id, lock=True)
    if contract.signed_at:
        raise HTTPException(400, "이미 서명한 계약서는 취소할 수 없습니다.")
    contract.canceled_at = contract.canceled_at or _now()
    db.commit()


def delete_contract(db: Session, admin: User, contract_id: int) -> None:
    """잘못 작성한 계약서를 완전히 지운다. 누가 무엇을 지웠는지만 남긴다"""
    contract = _get(db, contract_id, lock=True)
    write_audit_log(
        db,
        "CONTRACT_DELETED",
        actor_id=admin.id,
        target_user_id=contract.user_id,
        details={"contract_id": contract.id, "status": get_status(contract)},
    )
    db.delete(contract)
    db.commit()


def _number(contract: LaborContract) -> str:
    return f"LC-{contract.id:06d}"


def _signed_pdf(contract: LaborContract) -> bytes:
    if _hash(contract.pdf) != contract.pdf_hash:
        raise HTTPException(500, "저장된 계약서가 서명 당시와 다릅니다. 관리자에게 알려 주세요.")
    return contract.pdf


def _build(contract: LaborContract, document: dict, **signed) -> bytes:
    number = _number(contract)
    if contract.kind == "resign":
        return build_resignation_pdf(number=number, document=document, **signed)
    return build_pdf(number=number, document=document, seal=contract.seal, **signed)


def get_pdf(db: Session, contract_id: int) -> tuple[bytes, str]:
    """서명 전이면 확인용 PDF"""
    contract = _get(db, contract_id)
    if contract.signed_at:
        return _signed_pdf(contract), get_filename(contract)
    return _build(contract, contract.document), get_filename(contract)


def get_signatures(db: Session, contract_id: int) -> SignaturesResponse:
    contract = _get(db, contract_id)
    return SignaturesResponse(
        seal=to_data_url(contract.seal) if contract.seal else None,
        signature=to_data_url(contract.signature) if contract.signature else None,
    )


def get_filename(contract: LaborContract) -> str:
    title = {"full": "근로계약서", "addendum": "근로계약서 별첨", "resign": "사직서"}[contract.kind]
    day = contract.start_date or (contract.signed_at or contract.created_at).date()
    return f"{title}_{contract.name}_{day}.pdf"


# ── 직원 본인 ─────────────────────────────────────────────────────────────


def list_mine(db: Session, user: User) -> list[LaborContract]:
    # 가입하기 전에 서명한 계약서는 이름과 생년월일이 같으면 본인 계정에 연결한다
    if user.birth_date and user.status == StatusEnum.approved:
        unlinked = db.scalars(
            select(LaborContract).where(
                LaborContract.user_id.is_(None),
                LaborContract.signed_at.isnot(None),
                LaborContract.name == user.name,
                LaborContract.birth_date == user.birth_date,
            )
        ).all()
        if unlinked:
            for contract in unlinked:
                contract.user_id = user.id
            db.commit()
    return db.scalars(
        select(LaborContract)
        .where(LaborContract.user_id == user.id, LaborContract.signed_at.isnot(None))
        .order_by(LaborContract.id.desc())
    ).all()


def get_my_pdf(db: Session, user: User, contract_id: int) -> tuple[bytes, str]:
    contract = _get(db, contract_id)
    if contract.user_id != user.id or not contract.signed_at:
        raise HTTPException(404, "근로계약서를 찾을 수 없습니다.")
    return _signed_pdf(contract), get_filename(contract)


# ── 링크로 서명 (로그인 불필요) ───────────────────────────────────────────


def _find(db: Session, token: str, lock: bool = False) -> LaborContract:
    stmt = select(LaborContract).where(LaborContract.token_hash == _hash(token))
    contract = db.scalar(stmt.with_for_update() if lock else stmt)
    if not contract:
        raise HTTPException(404, "잘못된 링크입니다. 받은 주소를 다시 확인해 주세요.")
    return contract


def _mask(name: str) -> str:
    if len(name) <= 2:
        return name[:1] + "*"
    return name[0] + "*" * (len(name) - 2) + name[-1]


def get_sign_page(db: Session, token: str) -> SignPageResponse:
    contract = _find(db, token)
    status = get_status(contract)
    if status == "signed":
        if contract.expires_at <= _now():
            status = "expired"
        elif contract.failed_count >= MAX_FAILURES:
            status = "locked"
    return SignPageResponse(kind=contract.kind, name=_mask(contract.name), status=status)


def _unlock(db: Session, token: str, password: str) -> LaborContract:
    """비밀번호를 확인한다. 같은 계약서의 요청은 하나씩 처리되도록 행을 잠근다"""
    contract = _find(db, token, lock=True)
    if contract.canceled_at:
        raise HTTPException(410, "취소된 문서입니다. 담당자에게 문의해 주세요.")
    if contract.expires_at <= _now():
        raise HTTPException(410, "링크가 만료되었습니다. 담당자에게 새 링크를 요청해 주세요.")
    if contract.failed_count < MAX_FAILURES and verify_password(password, contract.password_hash):
        contract.failed_count = 0
        return contract

    contract.failed_count = min(contract.failed_count + 1, MAX_FAILURES)
    left = MAX_FAILURES - contract.failed_count
    db.commit()
    if left == 0:
        raise HTTPException(
            423, "비밀번호를 5번 틀려 링크가 잠겼습니다. 담당자에게 새 링크를 요청해 주세요."
        )
    raise HTTPException(403, f"비밀번호가 맞지 않습니다. {left}번 더 틀리면 링크가 잠깁니다.")


def _download_key(contract_id: int, expires: int) -> str:
    message = f"contract-pdf.{contract_id}.{expires}".encode()
    return hmac.new(settings.JWT_SECRET_KEY.encode(), message, hashlib.sha256).hexdigest()


def _sign_response(contract: LaborContract, token: str) -> SignDocumentResponse:
    path = None
    if contract.signed_at:
        expires = int(time.time()) + DOWNLOAD_SECONDS
        key = _download_key(contract.id, expires)
        path = f"/api/contracts/sign/{token}/pdf?expires={expires}&key={key}"
    return SignDocumentResponse(
        document=contract.document,
        expires_at=contract.expires_at,
        signed_at=contract.signed_at,
        pdf_path=path,
    )


def open_contract(db: Session, token: str, password: str) -> SignDocumentResponse:
    contract = _unlock(db, token, password)
    contract.opened_at = contract.opened_at or _now()
    db.commit()
    return _sign_response(contract, token)


def _client_ip(request: Request) -> str:
    """Cloudflare 와 nginx 뒤에 있어 헤더에서 실제 접속 주소를 찾는다"""
    host = request.client.host if request.client else ""
    headers = request.headers
    return (headers.get("cf-connecting-ip") or headers.get("x-real-ip") or host)[:45]


def _fill_document(contract: LaborContract, body: SignRequest) -> dict:
    """서명하는 사람이 직접 입력한 내용을 문서에 채운다"""
    document = contract.document
    if contract.kind == "resign":
        if not body.last_work_date or not body.reason:
            raise HTTPException(400, "마지막 근무일과 사직 사유를 입력해 주세요.")
        answers = {"last_work_date": body.last_work_date.isoformat(), "reason": body.reason}
        return {**document, "resignation": {**document["resignation"], **answers}}
    if len(body.address) < 5:
        raise HTTPException(400, "주소를 입력해 주세요.")
    return {**document, "worker": {**document["worker"], "address": body.address}}


def sign_contract(
    db: Session, token: str, body: SignRequest, request: Request
) -> SignDocumentResponse:
    signature = read_png(body.signature)
    contract = _unlock(db, token, body.password)
    # 완료 응답을 못 받고 다시 누른 경우에는 처음 서명한 결과를 돌려준다
    if not contract.signed_at:
        now = _now()
        document = _fill_document(contract, body)
        ip = _client_ip(request)
        agent = request.headers.get("user-agent", "")[:300]
        pdf = _build(
            contract,
            document,
            signature=signature,
            signed_at=now,
            signed_ip=ip,
            signed_agent=agent,
        )
        contract.document = document
        contract.signature = signature
        contract.opened_at = contract.opened_at or now
        contract.signed_at = now
        contract.signed_ip = ip
        contract.signed_agent = agent
        contract.pdf = pdf
        contract.pdf_hash = _hash(pdf)
    db.commit()
    return _sign_response(contract, token)


def get_link_pdf(db: Session, token: str, expires: int, key: str) -> tuple[bytes, str]:
    contract = _find(db, token)
    valid = hmac.compare_digest(key.encode(), _download_key(contract.id, expires).encode())
    if not contract.signed_at or not valid or expires < time.time():
        raise HTTPException(403, "내려받기 시간이 지났습니다. 받은 링크를 다시 열어 주세요.")
    return _signed_pdf(contract), get_filename(contract)


# ── 보관 기간 ─────────────────────────────────────────────────────────────


def purge_contracts(db: Session) -> int:
    """직원 계정이 있는 계약서는 계정과 함께 삭제된다. 나머지를 매일 정리한다

    서명하지 않은 계약서는 링크 만료 30일 뒤, 계정 없이 서명만 한 계약서는 계약이 끝나고 3년 뒤.
    """
    now = _now()
    result = db.execute(
        delete(LaborContract).where(
            or_(
                and_(
                    LaborContract.signed_at.is_(None),
                    LaborContract.expires_at <= now - timedelta(days=UNSIGNED_RETENTION_DAYS),
                ),
                and_(
                    LaborContract.user_id.is_(None),
                    LaborContract.signed_at.isnot(None),
                    LaborContract.end_date <= _years_before(now.date(), RETENTION_YEARS),
                ),
            )
        )
    )
    db.commit()
    return result.rowcount
