import secrets
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import now_kst
from app.modules.auth.models import PositionEnum, StatusEnum, User
from app.modules.lostfound.models import FoundItem, LostReport
from app.modules.lostfound.schemas import FoundItemRequest, LostReportRequest, ReturnRequest

# 손으로 적었을 때 헷갈리는 글자(0·O, 1·I·L, 2·Z, 5·S, 6·G, 8·B, U·V 등)는 뺀다
LETTERS = "ACDEFHJKMNPRTWXY"
DIGITS = "234679"
CODE_LENGTH = 4
STAFF_POSITIONS = (PositionEnum.admin, PositionEnum.leader, PositionEnum.crew)
MAX_ROWS = 200


def _now() -> datetime:
    return now_kst().replace(tzinfo=None)


def _staff_query(db: Session):
    """미화를 뺀 재직자"""
    return db.query(User).filter(
        User.position.in_(STAFF_POSITIONS),
        User.status == StatusEnum.approved,
        User.is_active.is_(True),
        User.deleted_at.is_(None),
    )


def list_staff(db: Session) -> list[User]:
    return sorted(
        _staff_query(db), key=lambda user: (STAFF_POSITIONS.index(user.position), user.name)
    )


def _get_staff(db: Session, user_id: int) -> User:
    user = _staff_query(db).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(400, "선택할 수 없는 직원입니다.")
    return user


def _search(query, columns, keyword: str):
    for word in keyword.split():
        query = query.filter(or_(*(column.contains(word, autoescape=True) for column in columns)))
    return query


# ── 습득물 ──


def list_found(db: Session, done: bool, keyword: str) -> list[FoundItem]:
    query = db.query(FoundItem)
    columns = [FoundItem.code, FoundItem.item, FoundItem.place, FoundItem.finder_name]
    if done:
        query = query.filter(FoundItem.returned_at.isnot(None))
        columns += [FoundItem.receiver_name, FoundItem.receiver_phone, FoundItem.handler_name]
        order = [FoundItem.returned_at.desc()]
    else:
        query = query.filter(FoundItem.returned_at.is_(None))
        order = [FoundItem.found_date.desc(), FoundItem.id.desc()]
    return _search(query, columns, keyword).order_by(*order).limit(MAX_ROWS).all()


def _get_found(db: Session, item_id: int) -> FoundItem:
    found = db.get(FoundItem, item_id)
    if found is None:
        raise HTTPException(404, "습득물을 찾을 수 없습니다.")
    return found


def _make_code() -> str:
    """영문과 숫자가 모두 들어간 접수번호"""
    while True:
        code = "".join(secrets.choice(LETTERS + DIGITS) for _ in range(CODE_LENGTH))
        if any(c in LETTERS for c in code) and any(c in DIGITS for c in code):
            return code


def create_found(db: Session, body: FoundItemRequest) -> FoundItem:
    if body.finder_id is None:
        raise HTTPException(400, "습득자를 선택해 주세요.")
    finder = _get_staff(db, body.finder_id)
    finder_id, finder_name = finder.id, finder.name
    for _ in range(10):
        found = FoundItem(
            code=_make_code(),
            finder_id=finder_id,
            finder_name=finder_name,
            **body.model_dump(exclude={"finder_id"}),
        )
        db.add(found)
        try:
            db.commit()
        except IntegrityError:
            # 이미 쓰인 접수번호 — 새 번호로 다시 저장한다
            db.rollback()
            continue
        return found
    raise HTTPException(503, "접수번호를 만들지 못했습니다. 다시 시도해 주세요.")


def update_found(db: Session, item_id: int, body: FoundItemRequest) -> None:
    found = _get_found(db, item_id)
    for field, value in body.model_dump(exclude={"finder_id"}).items():
        setattr(found, field, value)
    if body.finder_id is not None:
        finder = _get_staff(db, body.finder_id)
        found.finder_id, found.finder_name = finder.id, finder.name
    db.commit()


def return_found(db: Session, item_id: int, body: ReturnRequest) -> None:
    found = _get_found(db, item_id)
    if found.returned_at is not None:
        raise HTTPException(409, "이미 찾아간 물건입니다.")
    handler = _get_staff(db, body.handler_id)
    found.returned_at = _now()
    found.handler_id, found.handler_name = handler.id, handler.name
    found.receiver_name, found.receiver_phone = body.receiver_name, body.receiver_phone
    db.commit()


def cancel_return(db: Session, item_id: int) -> None:
    """잘못 처리한 경우 보관 중으로 되돌린다"""
    found = _get_found(db, item_id)
    found.returned_at = found.handler_id = None
    found.handler_name = found.receiver_name = found.receiver_phone = ""
    db.commit()


def delete_found(db: Session, item_id: int) -> None:
    db.delete(_get_found(db, item_id))
    db.commit()


# ── 분실 접수 ──


def list_reports(db: Session, done: bool, keyword: str) -> list[LostReport]:
    resolved = LostReport.resolved_at
    query = db.query(LostReport).filter(resolved.isnot(None) if done else resolved.is_(None))
    columns = [
        LostReport.item,
        LostReport.detail,
        LostReport.place,
        LostReport.customer_name,
        LostReport.phone,
    ]
    order = [resolved.desc()] if done else [LostReport.lost_date.desc(), LostReport.id.desc()]
    return _search(query, columns, keyword).order_by(*order).limit(MAX_ROWS).all()


def _get_report(db: Session, report_id: int) -> LostReport:
    report = db.get(LostReport, report_id)
    if report is None:
        raise HTTPException(404, "분실 접수를 찾을 수 없습니다.")
    return report


def create_report(db: Session, body: LostReportRequest) -> None:
    db.add(LostReport(**body.model_dump()))
    db.commit()


def update_report(db: Session, report_id: int, body: LostReportRequest) -> None:
    report = _get_report(db, report_id)
    for field, value in body.model_dump().items():
        setattr(report, field, value)
    db.commit()


def resolve_report(db: Session, report_id: int, resolved: bool) -> None:
    _get_report(db, report_id).resolved_at = _now() if resolved else None
    db.commit()


def delete_report(db: Session, report_id: int) -> None:
    db.delete(_get_report(db, report_id))
    db.commit()
