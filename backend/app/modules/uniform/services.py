from datetime import date
from typing import NamedTuple

from fastapi import HTTPException
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.config import now_kst
from app.modules.auth.models import PositionEnum, User
from app.modules.uniform.models import UniformReturn, UniformStock, UserUniform
from app.modules.uniform.schemas import (
    IssueRequest,
    UniformStockBulkItem,
    UniformUpdate,
)


class Item(NamedTuple):
    label: str
    style_column: str
    size_column: str | None


class Variant(NamedTuple):
    item: str
    style: str
    size: str | None
    name: str


ITEMS = {
    "hat":          Item("모자", "hat", None),
    "belt":         Item("멜빵", "belt", None),
    "top":          Item("긴팔", "top_style", "top_size"),
    "short_sleeve": Item("반팔", "short_sleeve_style", "short_sleeve_size"),
    "bottom":       Item("하의", "bottom_style", "bottom_size"),
    "necktie":      Item("넥타이", "necktie", None),
}

_SHIRT_SIZES = {"남": ("95", "100", "105", "110", "115"), "여": ("44", "55", "66", "77")}
_PANTS_SIZES = {"남": ("29", "30", "32", "34", "36"), "여": ("44", "55", "66", "77")}


def _build_variants() -> dict[str, Variant]:
    """재고 항목 키 → 품목. 키는 DB 에 저장되어 있으므로 바꾸지 않는다"""
    variants = {f"hat_{style}": Variant("hat", style, None, style) for style in ("헌팅캡", "페도라")}
    variants |= {f"belt_{style}": Variant("belt", style, None, style) for style in ("남", "여")}
    for item, prefix in (("top", "top"), ("short_sleeve", "short")):
        for style in ("데님", "체크"):
            for cut, sizes in _SHIRT_SIZES.items():
                variants |= {
                    f"{prefix}_{style}_{cut}_{size}": Variant(item, style, size, f"{style} {cut} {size}")
                    for size in sizes
                }
    for cut, sizes in _PANTS_SIZES.items():
        variants |= {f"bottom_{cut}_{size}": Variant("bottom", cut, size, f"{cut} {size}") for size in sizes}
    variants |= {f"necktie_{style}": Variant("necktie", style, None, style) for style in ("남", "여")}
    return variants


VARIANTS = _build_variants()


# ── 조회 ──────────────────────────────────────────────────────────────────
def _read_item(uniform: UserUniform, item: str) -> tuple[str | None, str | None]:
    _, style_column, size_column = ITEMS[item]
    return getattr(uniform, style_column), getattr(uniform, size_column) if size_column else None


def _write_item(uniform: UserUniform, item: str, style: str | None, size: str | None, issued_on: date | None) -> None:
    _, style_column, size_column = ITEMS[item]
    setattr(uniform, style_column, style)
    if size_column:
        setattr(uniform, size_column, size)
    dates = dict(uniform.issued_dates or {})
    dates.pop(item, None)
    if issued_on:
        dates[item] = issued_on.isoformat()
    uniform.issued_dates = dates or None
    uniform.updated_at = now_kst()


def _holdings(uniform: UserUniform | None) -> list[dict]:
    if not uniform:
        return []
    dates = uniform.issued_dates or {}
    result = []
    for key, item in ITEMS.items():
        style, size = _read_item(uniform, key)
        if style:
            result.append({
                "item": key, "label": item.label, "style": style, "size": size, "issued_on": dates.get(key),
            })
    return result


def _return_out(row: UniformReturn) -> dict:
    return {
        "id": row.id,
        "item": row.item,
        "label": ITEMS[row.item].label,
        "style": row.style,
        "size": row.size,
        "issued_on": row.issued_on,
        "returned_on": row.returned_on,
    }


def _serialize(user: User, uniform: UserUniform | None, returns: list[UniformReturn]) -> dict:
    return {
        "user_id": user.id,
        "name": user.name,
        "position": user.position.value,
        "gender": user.gender.value if user.gender else None,
        "is_active": user.is_active and user.deleted_at is None,
        **{column: getattr(uniform, column, None) for column in UniformUpdate.model_fields},
        "holdings": _holdings(uniform),
        "returns": [_return_out(row) for row in returns],
    }


def _get_uniform(db: Session, user_id: int) -> UserUniform | None:
    return db.scalar(select(UserUniform).where(UserUniform.user_id == user_id))


def _get_returns(db: Session, user_id: int) -> list[UniformReturn]:
    return list(db.scalars(
        select(UniformReturn)
        .where(UniformReturn.user_id == user_id)
        .order_by(UniformReturn.returned_on.desc(), UniformReturn.id.desc())
    ))


def _get_user(db: Session, user_id: int) -> User:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(404, "사용자를 찾을 수 없습니다.")
    return user


def _get_detail(db: Session, user_id: int) -> dict:
    return _serialize(_get_user(db, user_id), _get_uniform(db, user_id), _get_returns(db, user_id))


def get_my_uniform(db: Session, user: User) -> dict:
    return {
        "holdings": _holdings(_get_uniform(db, user.id)),
        "returns": [_return_out(row) for row in _get_returns(db, user.id)],
    }


def list_uniforms(db: Session, include_left: bool) -> list[dict]:
    """재직 중인 크루·리더. include_left 면 유니폼을 반납하지 않은 퇴사자도 포함한다"""
    uniforms = {uniform.user_id: uniform for uniform in db.scalars(select(UserUniform))}
    returns: dict[int, list[UniformReturn]] = {}
    for row in db.scalars(select(UniformReturn).order_by(UniformReturn.returned_on.desc(), UniformReturn.id.desc())):
        returns.setdefault(row.user_id, []).append(row)

    working = User.is_active.is_(True) & User.deleted_at.is_(None)
    left_with_uniform = [user_id for user_id, uniform in uniforms.items() if _holdings(uniform)] if include_left else []
    users = db.scalars(
        select(User)
        .where(User.position.in_([PositionEnum.crew, PositionEnum.leader]))
        .where(or_(working, User.id.in_(left_with_uniform)))
        .order_by(User.position, User.hire_date.is_(None), User.hire_date)
    )
    return [_serialize(user, uniforms.get(user.id), returns.get(user.id, [])) for user in users]


# ── 지급과 반납 ───────────────────────────────────────────────────────────
def issue_item(db: Session, user_id: int, body: IssueRequest) -> dict:
    """품목을 지급한다. 이미 가지고 있으면 내용을 고친다"""
    variant = VARIANTS.get(body.item_key)
    if not variant:
        raise HTTPException(404, "존재하지 않는 항목입니다.")
    _get_user(db, user_id)
    uniform = _get_uniform(db, user_id)
    if not uniform:
        uniform = UserUniform(user_id=user_id)
        db.add(uniform)
    _write_item(uniform, variant.item, variant.style, variant.size, body.issued_on)
    db.commit()
    return _get_detail(db, user_id)


def _get_held(db: Session, user_id: int, item: str) -> UserUniform:
    uniform = _get_uniform(db, user_id)
    if not uniform or not _read_item(uniform, item)[0]:
        raise HTTPException(409, "가지고 있지 않은 유니폼입니다.")
    return uniform


def remove_item(db: Session, user_id: int, item: str) -> dict:
    """잘못 입력한 지급을 지운다 (반납 기록을 남기지 않는다)"""
    _write_item(_get_held(db, user_id, item), item, None, None, None)
    db.commit()
    return _get_detail(db, user_id)


def return_item(db: Session, user_id: int, item: str, returned_on: date) -> dict:
    uniform = _get_held(db, user_id, item)
    style, size = _read_item(uniform, item)
    issued = (uniform.issued_dates or {}).get(item)
    issued_on = date.fromisoformat(issued) if issued else None
    if issued_on and returned_on < issued_on:
        raise HTTPException(400, "반납일은 지급일보다 빠를 수 없습니다.")
    db.add(UniformReturn(
        user_id=user_id, item=item, style=style, size=size, issued_on=issued_on, returned_on=returned_on,
    ))
    _write_item(uniform, item, None, None, None)
    db.commit()
    return _get_detail(db, user_id)


def cancel_return(db: Session, return_id: int) -> dict:
    """잘못 누른 반납을 되돌려 다시 가지고 있는 상태로 만든다"""
    row = db.get(UniformReturn, return_id)
    if not row:
        raise HTTPException(404, "반납 기록을 찾을 수 없습니다.")
    user_id = row.user_id
    uniform = _get_uniform(db, user_id)
    if not uniform:
        uniform = UserUniform(user_id=user_id)
        db.add(uniform)
    elif _read_item(uniform, row.item)[0]:
        raise HTTPException(409, f"이미 다른 {ITEMS[row.item].label}을(를) 받아 되돌릴 수 없습니다.")
    _write_item(uniform, row.item, row.style, row.size, row.issued_on)
    db.delete(row)
    db.commit()
    return _get_detail(db, user_id)


def upsert_uniform(db: Session, user_id: int, data: UniformUpdate) -> dict:
    """이전 화면의 한 번에 저장. 바뀐 품목은 지급일을 알 수 없으므로 지운다"""
    _get_user(db, user_id)
    uniform = _get_uniform(db, user_id)
    if not uniform:
        uniform = UserUniform(user_id=user_id)
        db.add(uniform)
    before = {item: _read_item(uniform, item) for item in ITEMS}
    for column, value in data.model_dump().items():
        setattr(uniform, column, value)
    dates = {
        item: day for item, day in (uniform.issued_dates or {}).items() if _read_item(uniform, item) == before[item]
    }
    uniform.issued_dates = dates or None
    uniform.updated_at = now_kst()
    db.commit()
    return _get_detail(db, user_id)


# ── 재고 ──────────────────────────────────────────────────────────────────
def list_stock(db: Session) -> list[dict]:
    quantities = {stock.item_key: stock.quantity for stock in db.scalars(select(UniformStock))}
    issued: dict[tuple, int] = {}
    for uniform in db.scalars(select(UserUniform)):
        for item in ITEMS:
            held = (item, *_read_item(uniform, item))
            issued[held] = issued.get(held, 0) + 1
    result = []
    for item_key, variant in VARIANTS.items():
        quantity = quantities.get(item_key, 0)
        count = issued.get((variant.item, variant.style, variant.size), 0)
        result.append({
            "item_key": item_key,
            "item": variant.item,
            "category": ITEMS[variant.item].label,
            "variant": variant.name,
            "style": variant.style,
            "size": variant.size,
            "quantity": quantity,
            "issued": count,
            "remaining": quantity - count,
        })
    return result


def update_stocks(db: Session, items: list[UniformStockBulkItem]) -> list[dict]:
    if any(item.item_key not in VARIANTS for item in items):
        raise HTTPException(404, "존재하지 않는 항목입니다.")
    stocks = {stock.item_key: stock for stock in db.scalars(select(UniformStock))}
    for item_key, quantity in {item.item_key: item.quantity for item in items}.items():
        if item_key in stocks:
            stocks[item_key].quantity = quantity
        else:
            db.add(UniformStock(item_key=item_key, quantity=quantity))
    db.commit()
    return list_stock(db)
