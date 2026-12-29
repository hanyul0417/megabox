"""재고 품목 대량 등록과 재고표 내보내기

양식과 내보내기 파일은 품목 정보 열이 같아서, 내보낸 파일을 고쳐 올려도 품목 정보만 바뀐다.
전월재고 같은 수량은 '입력' 이라고 적힌 양식의 열에서만 읽는다. 내보낸 표의 계산값이
직접 입력한 값으로 굳어 버리는 것을 막기 위해서다.
"""

from decimal import Decimal

from fastapi import HTTPException, UploadFile
from sqlalchemy.dialects.mysql import insert
from sqlalchemy.orm import Session

from app.modules.concession import excel, services
from app.modules.concession.models import Product, StockItem, StockMonth

INFO_HEADERS = ["업체", "품목명", "단위", "용량", "박스당 수량", "최소 수량", "연결 상품"]
INFO_WIDTHS = [16, 28, 8, 12, 12, 12, 30]

INFO_COLUMNS = {
    "vendor": ("업체", "업체명"),
    "unit": ("단위",),
    "capacity": ("용량",),
    "pack_size": ("박스당수량",),
    "min_quantity": ("최소수량",),
    "products": ("연결상품",),
}
# 열 이름, 소수 자리
INPUTS = {
    "opening_quantity": ("전월재고 입력", 3),
    "actual_quantity": ("실재고 입력", 3),
    "waste_quantity": ("폐기 입력", 3),
    "unit_price": ("입고단가 입력", 2),
}


def _number(value: Decimal | None) -> float | None:
    return None if value is None else float(value)


def _plain(value: Decimal) -> str:
    return f"{value:f}".rstrip("0").rstrip(".") if "." in f"{value:f}" else f"{value:f}"


def _info(row: dict, links: dict[int, list[dict]]) -> list:
    products = ", ".join(
        f"{link['code']}*{_plain(link['quantity'])}" for link in links[row["item_id"]]
    )
    return [
        row["vendor_name"],
        row["name"],
        row["unit"],
        row["capacity"],
        _number(row["pack_size"]),
        _number(row["min_quantity"]),
        products or None,
    ]


def _sorted_rows(db: Session, month: str) -> list[dict]:
    rows = services.get_stock(db, month)["rows"]
    return sorted(
        rows,
        key=lambda row: (
            row["vendor_name"] == services.DEFAULT_VENDOR,
            row["vendor_name"],
            row["name"],
        ),
    )


def template(db: Session, month: str) -> bytes:
    """이미 등록한 품목이 채워진 양식. 아래에 줄을 더하면 새 품목이 된다"""
    links = services.product_links(db)
    return excel.build_sheet(
        INFO_HEADERS + [name for name, _ in INPUTS.values()],
        [
            [
                *_info(row, links),
                _number(row["opening_input"]),
                _number(row["actual_input"]),
                _number(row["waste"] or None),
                _number(row["unit_price_input"]),
            ]
            for row in _sorted_rows(db, month)
        ],
        INFO_WIDTHS + [14] * len(INPUTS),
    )


def export(db: Session, month: str) -> bytes:
    links = services.product_links(db)
    rows = _sorted_rows(db, month)
    headers = [
        "전월재고수량",
        "당월입고수량",
        "당월판매수량",
        "실재고수량",
        "로스(폐기)",
        "로스(차이)",
        "입고단가",
        "입고금액",
        "실재고 합계",
    ]
    lines = [
        [
            *_info(row, links),
            _number(row["opening"]),
            _number(row["received"]),
            _number(row["sold"]),
            _number(row["expected"] if row["actual_input"] is None else row["actual_input"]),
            _number(row["waste"]),
            _number(row["difference"]),
            None if row["unit_price"] is None else round(float(row["unit_price"]), 2),
            row["received_amount"],
            row["stock_amount"],
        ]
        for row in rows
    ]
    # 품목명이 비어 있으면 다시 올려도 품목으로 읽지 않는다
    total = ["합계"] + [None] * (len(INFO_HEADERS) + len(headers) - 3)
    total += [sum(row["received_amount"] for row in rows), sum(row["stock_amount"] for row in rows)]
    return excel.build_sheet(INFO_HEADERS + headers, [*lines, total], INFO_WIDTHS + [13] * 9)


def _parse_products(
    text: str, products: dict[str, int]
) -> tuple[dict[int, Decimal], str | None]:
    """'10001*1, 20001*0.5' → {상품 id: 수량}. 수량을 안 적으면 1"""
    links: dict[int, Decimal] = {}
    for part in text.replace("\n", ",").split(","):
        part = part.strip()
        if not part:
            continue
        code, _, amount = part.rpartition("*") if "*" in part else (part, "", "1")
        product_id = products.get(code.strip().lower())
        quantity = excel.parse_decimal(amount.strip())
        if product_id is None:
            return {}, f"없는 상품코드({code.strip()[:20]})"
        if not quantity:
            return {}, f"연결 상품 수량 오류({part[:20]})"
        links[product_id] = quantity
    return links, None


def upload(db: Session, month: str, file: UploadFile) -> dict:
    """품목명이 같으면 고치고 없으면 추가한다. 빈칸은 바꾸지 않는다.

    잘못된 줄이 있으면 아무것도 저장하지 않는다.
    """
    inputs = {key: ("".join(name.split()),) for key, (name, _) in INPUTS.items()}
    rows = excel.read_rows(file, {"name": ("품목명",)}, INFO_COLUMNS | inputs)
    products = {
        product.code.lower(): product.id for product in db.query(Product).filter(Product.is_active)
    }

    parsed: dict[str, tuple[dict, dict, dict | None]] = {}
    errors = []
    for number, row in rows:
        name = row["name"]
        if not name:
            if row["vendor"] != "합계":
                errors.append(f"{number}행 품목명 없음")
            continue
        if name.lower() in parsed:
            errors.append(f"{number}행 품목명 중복({name[:20]})")
            continue
        limits = {"name": 100, "vendor": 100, "unit": 20, "capacity": 50}
        if any(len(row[key]) > limit for key, limit in limits.items()):
            errors.append(f"{number}행 글자 수 초과")
            continue

        info = {key: row[key] for key in ("vendor", "unit", "capacity") if row[key]}
        info["name"] = name
        if row["pack_size"]:
            info["pack_size"] = excel.parse_decimal(row["pack_size"])
            if not info["pack_size"]:
                errors.append(f"{number}행 박스당 수량 오류({row['pack_size'][:20]})")
        if row["min_quantity"]:
            info["min_quantity"] = excel.parse_decimal(row["min_quantity"])
            if info["min_quantity"] is None:
                errors.append(f"{number}행 최소 수량 오류({row['min_quantity'][:20]})")
            info["min_quantity"] = info["min_quantity"] or None  # 0 이면 추천하지 않는다
        values = {}
        for key, (title, places) in INPUTS.items():
            if row[key]:
                values[key] = excel.parse_decimal(row[key], places)
                if values[key] is None:
                    errors.append(f"{number}행 {title} 오류({row[key][:20]})")
        links = None
        if row["products"]:
            links, error = _parse_products(row["products"], products)
            if error:
                errors.append(f"{number}행 {error}")
        parsed[name.lower()] = (info, values, links)
    excel.raise_row_errors(errors)
    if not parsed:
        raise HTTPException(400, "엑셀에 입력된 품목이 없습니다.")

    items = {
        item.name.lower(): item
        for item in db.query(StockItem).filter(StockItem.deleted_month.is_(None))
    }
    vendors: dict[str, int] = {}
    created = 0
    all_links = {}
    for key, (info, values, links) in parsed.items():
        item = items.get(key)
        vendor = info.pop("vendor", None if item else services.DEFAULT_VENDOR)
        if vendor:
            if vendor not in vendors:
                vendors[vendor] = services.get_or_create_vendor(db, vendor).id
            info["vendor_id"] = vendors[vendor]
        if item is None:
            item = StockItem()
            db.add(item)
            created += 1
        for field, value in info.items():
            setattr(item, field, value)
        db.flush()
        if values:
            db.execute(
                insert(StockMonth)
                .values(item_id=item.id, month=month, **values)
                .on_duplicate_key_update(**values)
            )
        if links is not None:
            all_links[item.id] = links
    if all_links:
        services.save_product_links(db, all_links)
    db.commit()
    return {"created": created, "updated": len(parsed) - created}
