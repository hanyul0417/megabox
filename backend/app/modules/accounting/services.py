from fastapi import HTTPException, UploadFile
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core import excel
from app.modules.accounting.models import Distributor
from app.modules.accounting.schemas import DistributorRequest
from app.modules.film.models import Film

NAME_HEADERS = {"name": ("업체명", "업체", "배급사")}
OPTIONAL_HEADERS = {
    "bank": ("은행", "은행명"),
    "account_number": ("계좌번호", "은행계좌번호"),
    "manager": ("부금담당자", "담당자"),
    "email": ("이메일", "메일주소1", "메일주소"),
    "phone": ("연락처",),
}


def list_distributors(db: Session) -> list[Distributor]:
    return db.query(Distributor).order_by(Distributor.id).all()


def _get(db: Session, distributor_id: int) -> Distributor:
    distributor = db.get(Distributor, distributor_id)
    if distributor is None:
        raise HTTPException(404, "배급사를 찾을 수 없습니다.")
    return distributor


def _check_name(db: Session, name: str, exclude_id: int | None = None) -> None:
    # DB 비교는 ㈜ 와 (주) 를 같게 볼 수 있어 직접 비교한다
    for distributor in list_distributors(db):
        if distributor.id != exclude_id and distributor.name.lower() == name.lower():
            raise HTTPException(409, "이미 등록된 배급사입니다.")


def _films_of(db: Session, name: str) -> list[Film]:
    return [film for film in db.query(Film) if film.distributor.lower() == name.lower()]


def create_distributor(db: Session, body: DistributorRequest) -> Distributor:
    _check_name(db, body.name)
    distributor = Distributor(**body.model_dump())
    db.add(distributor)
    db.commit()
    return distributor


def update_distributor(db: Session, distributor_id: int, body: DistributorRequest) -> Distributor:
    distributor = _get(db, distributor_id)
    _check_name(db, body.name, distributor_id)
    if body.name != distributor.name:
        for film in _films_of(db, distributor.name):
            film.distributor = body.name
    # 예전 화면은 정산 방식을 보내지 않으므로 보낸 것만 바꾼다
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(distributor, field, value)
    db.commit()
    return distributor


def delete_distributor(db: Session, distributor_id: int) -> None:
    distributor = _get(db, distributor_id)
    if distributor.settlement == "weekly":
        # 배급사를 지워도 영화는 계속 주정산으로 남긴다
        for film in _films_of(db, distributor.name):
            if film.settlement == "":
                film.settlement = "weekly"
                film.settlement_day = distributor.settlement_day
    db.delete(distributor)
    db.commit()


def upload_distributors(db: Session, file: UploadFile) -> dict:
    """업체명이 같으면 고치고 없으면 추가한다. 빈칸은 바꾸지 않는다.

    잘못된 줄이 있으면 아무것도 저장하지 않는다.
    """
    rows = excel.read_rows(file, NAME_HEADERS, OPTIONAL_HEADERS, all_sheets=True)
    parsed: dict[str, DistributorRequest] = {}
    errors = []
    for number, row in rows:
        if not row["name"]:
            errors.append(f"{number}행 업체명 없음")
            continue
        try:
            body = DistributorRequest(**row)
        except ValidationError:
            errors.append(f"{number}행 글자 수 초과")
            continue
        if body.name.lower() in parsed:
            errors.append(f"{number}행 업체명 중복({body.name[:20]})")
        parsed[body.name.lower()] = body
    excel.raise_row_errors(errors)

    existing = {distributor.name.lower(): distributor for distributor in list_distributors(db)}
    created = updated = 0
    for key, body in parsed.items():
        distributor = existing.get(key)
        if distributor is None:
            db.add(Distributor(**body.model_dump()))
            db.flush()  # 엑셀 순서대로 번호를 매긴다
            created += 1
            continue
        changes = {
            field: value
            for field, value in body.model_dump(exclude={"name"}, exclude_unset=True).items()
            if value and value != getattr(distributor, field)
        }
        for field, value in changes.items():
            setattr(distributor, field, value)
        updated += bool(changes)
    db.commit()
    return {"created": created, "updated": updated}
