from collections import defaultdict
from datetime import date
from decimal import ROUND_HALF_UP, Decimal

from fastapi import HTTPException, UploadFile
from sqlalchemy.dialects.mysql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.config import now_kst
from app.modules.concession import excel
from app.modules.concession.models import (
    Product,
    ProductRecipe,
    ProductSale,
    RecipeComponent,
    StockItem,
    StockMonth,
    StockReceipt,
)
from app.modules.concession.schemas import (
    MAX_SALE,
    ComponentRequest,
    ProductRequest,
    ReceiptCreateRequest,
    ReceiptUpdateRequest,
    StockItemRequest,
    StockMonthUpdate,
)

ZERO = Decimal(0)
# 처음 등록한 구성은 지난달 판매에도 적용한다
FIRST_MONTH = "0000-01"


def _this_month() -> str:
    return now_kst().strftime("%Y-%m")


def _month_range(month: str) -> tuple[date, date]:
    """[이번 달 1일, 다음 달 1일)"""
    year, number = map(int, month.split("-"))
    return date(year, number, 1), date(year + number // 12, number % 12 + 1, 1)


def _won(quantity: Decimal, price: Decimal | None) -> int:
    return int((quantity * (price or ZERO)).quantize(Decimal(1), ROUND_HALF_UP))


# ── 재고 품목 ─────────────────────────────────────────────────────────────
def _get_item(db: Session, item_id: int) -> StockItem:
    item = db.get(StockItem, item_id)
    if not item or item.deleted_month:
        raise HTTPException(404, "재고 품목을 찾을 수 없습니다.")
    return item


def _check_items(db: Session, item_ids: list[int]) -> None:
    count = (
        db.query(StockItem)
        .filter(StockItem.id.in_(item_ids), StockItem.deleted_month.is_(None))
        .count()
    )
    if count != len(set(item_ids)):
        raise HTTPException(400, "삭제되었거나 없는 재고 품목이 있습니다.")


def _check_item_name(db: Session, name: str, except_id: int | None = None) -> None:
    query = db.query(StockItem.id).filter(
        StockItem.name == name, StockItem.deleted_month.is_(None)
    )
    if except_id is not None:
        query = query.filter(StockItem.id != except_id)
    if query.first():
        raise HTTPException(409, "같은 이름의 재고 품목이 이미 있습니다.")


def list_items(db: Session) -> list[dict]:
    items = db.query(StockItem).filter(StockItem.deleted_month.is_(None)).order_by(StockItem.name)
    prices = dict(
        db.query(StockReceipt.item_id, StockReceipt.unit_price)
        .order_by(StockReceipt.received_date, StockReceipt.id)
        .all()
    )
    return [
        {"id": item.id, "name": item.name, "unit": item.unit, "last_price": prices.get(item.id)}
        for item in items
    ]


def create_item(db: Session, body: StockItemRequest) -> StockItem:
    _check_item_name(db, body.name)
    item = StockItem(name=body.name, unit=body.unit)
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def update_item(db: Session, item_id: int, body: StockItemRequest) -> StockItem:
    item = _get_item(db, item_id)
    _check_item_name(db, body.name, item_id)
    item.name = body.name
    item.unit = body.unit
    db.commit()
    db.refresh(item)
    return item


def delete_item(db: Session, item_id: int) -> None:
    """이번 달부터 재고표에서 뺀다. 지난달까지의 기록은 남는다"""
    item = _get_item(db, item_id)
    month = _this_month()
    recipes = _load_recipes(db)
    active = {
        product.id: product.name for product in db.query(Product).filter(Product.is_active)
    }
    used = [
        name
        for product_id, name in active.items()
        if any(c.item_id == item_id for c in _recipe_at(recipes[product_id], month))
    ]
    if used:
        more = f" 외 {len(used) - 1}개" if len(used) > 1 else ""
        raise HTTPException(409, f"'{used[0]}'{more} 상품의 구성에서 먼저 빼 주세요.")
    item.deleted_month = month
    db.commit()


# ── 상품 구성 ─────────────────────────────────────────────────────────────
def _load_recipes(db: Session) -> dict[int, list[ProductRecipe]]:
    recipes = defaultdict(list)
    for recipe in (
        db.query(ProductRecipe)
        .options(selectinload(ProductRecipe.components))
        .order_by(ProductRecipe.start_month)
    ):
        recipes[recipe.product_id].append(recipe)
    return recipes


def _recipe_at(recipes: list[ProductRecipe], month: str) -> list[RecipeComponent]:
    """그 달에 적용되는 구성 (적용 시작 월이 가장 늦은 것)"""
    for recipe in reversed(recipes):
        if recipe.start_month <= month:
            return recipe.components
    return []


# ── 월 재고 ───────────────────────────────────────────────────────────────
def get_stock(db: Session, month: str) -> dict:
    """첫 기록부터 조회 월까지 차례로 이월해 계산한다.

    계산재고 = 전월재고 + 입고 - 판매(상품 판매수량 x 구성) - 폐기
    다음 달 전월재고 = 실재고 (입력하지 않았으면 계산재고)
    입고단가 = 직접 수정한 값 > 그 달 마지막 입고단가 > 지난달 단가
    """
    _, end = _month_range(month)

    receipts = defaultdict(list)
    for item_id, received, quantity, price in (
        db.query(
            StockReceipt.item_id,
            StockReceipt.received_date,
            StockReceipt.quantity,
            StockReceipt.unit_price,
        )
        .filter(StockReceipt.received_date < end)
        .order_by(StockReceipt.received_date, StockReceipt.id)
    ):
        receipts[item_id, received.strftime("%Y-%m")].append((quantity, price))

    recipes = _load_recipes(db)
    sold = defaultdict(lambda: ZERO)
    unlinked = set()
    for sale in db.query(ProductSale).filter(ProductSale.month <= month, ProductSale.quantity > 0):
        components = _recipe_at(recipes[sale.product_id], sale.month)
        if not components and sale.month == month:
            unlinked.add(sale.product_id)
        for component in components:
            sold[component.item_id, sale.month] += component.quantity * sale.quantity

    inputs = {
        (row.item_id, row.month): row
        for row in db.query(StockMonth).filter(StockMonth.month <= month)
    }

    months = defaultdict(set)
    for item_id, recorded_month in (*receipts, *sold, *inputs):
        months[item_id].add(recorded_month)

    rows = []
    for item in db.query(StockItem).order_by(StockItem.name):
        if item.deleted_month and month >= item.deleted_month:
            continue

        closing, last_price = ZERO, None
        row: dict = {}
        for current in sorted(months[item.id] | {month}):
            entry = inputs.get((item.id, current))
            lines = receipts.get((item.id, current), [])
            opening_input = entry.opening_quantity if entry else None
            actual = entry.actual_quantity if entry else None
            price_input = entry.unit_price if entry else None
            waste = (entry.waste_quantity if entry else None) or ZERO

            opening = closing if opening_input is None else opening_input
            price_auto = lines[-1][1] if lines else last_price
            price = price_auto if price_input is None else price_input
            received = sum((quantity for quantity, _ in lines), ZERO)
            used = sold.get((item.id, current), ZERO)
            expected = opening + received - used - waste
            row = {
                "opening": opening,
                "opening_auto": closing,
                "opening_input": opening_input,
                "received": received,
                "sold": used,
                "waste": waste,
                "expected": expected,
                "actual_input": actual,
                "difference": None if actual is None else actual - expected,
                "unit_price": price,
                "unit_price_auto": price_auto,
                "unit_price_input": price_input,
                "received_amount": sum(_won(quantity, p) for quantity, p in lines),
            }
            closing = expected if actual is None else actual
            last_price = price
        row["stock_amount"] = _won(closing, last_price)

        # 삭제한 품목은 지난달 표에 기록이 있을 때만 보여준다
        if item.deleted_month and not (
            row["opening"] or row["received"] or row["sold"] or row["waste"] or closing
        ):
            continue
        rows.append({"item_id": item.id, "name": item.name, "unit": item.unit, **row})

    names = (
        [n for (n,) in db.query(Product.name).filter(Product.id.in_(unlinked)).order_by(Product.name)]
        if unlinked
        else []
    )
    return {"rows": rows, "unlinked_products": names}


def update_stock_month(db: Session, month: str, item_id: int, body: StockMonthUpdate) -> None:
    item = db.get(StockItem, item_id)
    if not item or (item.deleted_month and month >= item.deleted_month):
        raise HTTPException(404, "재고 품목을 찾을 수 없습니다.")
    values = body.model_dump(exclude_unset=True)
    if not values:
        return
    # 두 관리자가 같은 줄을 동시에 고쳐도 서로 다른 칸은 지워지지 않는다
    db.execute(
        insert(StockMonth)
        .values(item_id=item_id, month=month, **values)
        .on_duplicate_key_update(**values)
    )
    db.commit()


# ── 입고 ──────────────────────────────────────────────────────────────────
def _receipt_response(receipt: StockReceipt) -> dict:
    return {
        "id": receipt.id,
        "item_id": receipt.item_id,
        "item_name": receipt.item.name,
        "unit": receipt.item.unit,
        "received_date": receipt.received_date,
        "quantity": receipt.quantity,
        "unit_price": receipt.unit_price,
        "amount": _won(receipt.quantity, receipt.unit_price),
    }


def _get_receipt(db: Session, receipt_id: int) -> StockReceipt:
    receipt = db.get(StockReceipt, receipt_id)
    if not receipt:
        raise HTTPException(404, "입고 내역을 찾을 수 없습니다.")
    return receipt


def list_receipts(db: Session, month: str) -> list[dict]:
    start, end = _month_range(month)
    return [
        _receipt_response(receipt)
        for receipt in db.query(StockReceipt)
        .options(joinedload(StockReceipt.item))
        .filter(StockReceipt.received_date >= start, StockReceipt.received_date < end)
        .order_by(StockReceipt.received_date.desc(), StockReceipt.id.desc())
    ]


def create_receipts(db: Session, body: ReceiptCreateRequest) -> None:
    _check_items(db, [line.item_id for line in body.lines])
    db.add_all(
        StockReceipt(received_date=body.received_date, **line.model_dump()) for line in body.lines
    )
    db.commit()


def update_receipt(db: Session, receipt_id: int, body: ReceiptUpdateRequest) -> None:
    receipt = _get_receipt(db, receipt_id)
    for key, value in body.model_dump().items():
        setattr(receipt, key, value)
    db.commit()


def delete_receipt(db: Session, receipt_id: int) -> None:
    db.delete(_get_receipt(db, receipt_id))
    db.commit()


# ── 상품 ──────────────────────────────────────────────────────────────────
def _get_product(db: Session, product_id: int) -> Product:
    product = db.get(Product, product_id)
    if not product or not product.is_active:
        raise HTTPException(404, "상품을 찾을 수 없습니다.")
    return product


def list_products(db: Session) -> list[dict]:
    items = {item.id: item for item in db.query(StockItem)}
    recipes = _load_recipes(db)
    month = _this_month()
    return [
        {
            "id": product.id,
            "code": product.code,
            "name": product.name,
            "components": [
                {
                    "item_id": component.item_id,
                    "name": items[component.item_id].name,
                    "unit": items[component.item_id].unit,
                    "quantity": component.quantity,
                }
                for component in _recipe_at(recipes[product.id], month)
            ],
        }
        for product in db.query(Product).filter(Product.is_active).order_by(Product.code)
    ]


def _save_recipe(
    db: Session, product_id: int, components: list[ComponentRequest], apply_to_past: bool
) -> None:
    wanted = {component.item_id: component.quantity for component in components}
    if len(wanted) != len(components):
        raise HTTPException(400, "같은 재고 품목이 두 번 들어 있습니다.")

    month = _this_month()
    recipes = _load_recipes(db)[product_id]
    current = {c.item_id: c.quantity for c in _recipe_at(recipes, month)}
    if wanted == current and not (apply_to_past and len(recipes) > 1):
        return
    if wanted:
        _check_items(db, list(wanted))

    start_month = FIRST_MONTH if apply_to_past or not recipes else month
    for recipe in recipes:
        if recipe.start_month >= start_month:
            db.delete(recipe)
    db.flush()
    db.add(
        ProductRecipe(
            product_id=product_id,
            start_month=start_month,
            components=[RecipeComponent(item_id=i, quantity=q) for i, q in wanted.items()],
        )
    )


def _commit_product(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "같은 상품코드가 이미 있습니다.") from error


def create_product(db: Session, body: ProductRequest) -> None:
    product = db.query(Product).filter(Product.code == body.code).first()
    if product and product.is_active:
        raise HTTPException(409, "같은 상품코드가 이미 있습니다.")
    if product:  # 삭제했던 상품코드는 판매 기록을 이어서 다시 쓴다
        product.name, product.is_active = body.name, True
    else:
        product = Product(code=body.code, name=body.name)
        db.add(product)
    try:
        db.flush()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "같은 상품코드가 이미 있습니다.") from error
    _save_recipe(db, product.id, body.components, body.apply_to_past)
    _commit_product(db)


def update_product(db: Session, product_id: int, body: ProductRequest) -> None:
    product = _get_product(db, product_id)
    other = db.query(Product).filter(Product.code == body.code, Product.id != product_id).first()
    if other:
        raise HTTPException(
            409,
            "같은 상품코드가 이미 있습니다."
            if other.is_active
            else "삭제한 상품이 쓰던 상품코드입니다. 다른 코드를 입력해 주세요.",
        )
    product.code, product.name = body.code, body.name
    _save_recipe(db, product_id, body.components, body.apply_to_past)
    _commit_product(db)


def delete_product(db: Session, product_id: int) -> None:
    """목록에서만 뺀다. 이미 판매한 수량은 재고 계산에 계속 쓰인다"""
    _get_product(db, product_id).is_active = False
    db.commit()


def upload_products(db: Session, file: UploadFile) -> dict:
    """상품코드가 있으면 메뉴명을 바꾸고 없으면 추가한다. 잘못된 줄이 있으면 아무것도 저장하지 않는다"""
    rows = excel.read_rows(file, {"code": excel.CODE_HEADERS, "name": excel.NAME_HEADERS})
    names: dict[str, str] = {}
    errors = []
    for number, row in rows:
        code, name = row["code"], row["name"]
        if not code or not name:
            errors.append(f"{number}행 {'상품코드' if not code else '메뉴명'} 없음")
        elif len(code) > 50 or len(name) > 100:
            errors.append(f"{number}행 글자 수 초과")
        elif names.get(code, name) != name:
            errors.append(f"{number}행 상품코드 중복({code})")
        else:
            names[code] = name
    excel.raise_row_errors(errors)

    # DB 는 대소문자를 구분하지 않으므로 같은 기준으로 찾는다
    existing = {product.code.lower(): product for product in db.query(Product)}
    created = updated = 0
    for code, name in names.items():
        product = existing.get(code.lower())
        if product is None:
            product = Product(code=code, name=name)
            db.add(product)
            existing[code.lower()] = product
            created += 1
        elif not product.is_active:
            product.name, product.is_active = name, True
            created += 1
        elif product.name != name:
            product.name = name
            updated += 1
    _commit_product(db)
    return {"created": created, "updated": updated}


def product_template() -> bytes:
    return excel.build_sheet(["상품코드", "메뉴명"], [], [18, 36])


# ── 판매 ──────────────────────────────────────────────────────────────────
def list_sales(db: Session, month: str) -> list[dict]:
    recipes = _load_recipes(db)
    quantities = dict(
        db.query(ProductSale.product_id, ProductSale.quantity).filter(ProductSale.month == month).all()
    )
    return [
        {
            "product_id": product.id,
            "code": product.code,
            "name": product.name,
            "quantity": quantities.get(product.id, 0),
            "has_recipe": bool(_recipe_at(recipes[product.id], month)),
        }
        for product in db.query(Product).order_by(Product.code)
        if product.is_active or quantities.get(product.id)
    ]


def _upsert_sales(db: Session, month: str, quantities: dict[int, int]) -> None:
    if quantities:
        statement = insert(ProductSale).values(
            [
                {"product_id": product_id, "month": month, "quantity": quantity}
                for product_id, quantity in quantities.items()
            ]
        )
        db.execute(statement.on_duplicate_key_update(quantity=statement.inserted.quantity))
    db.commit()


def set_sale(db: Session, month: str, product_id: int, quantity: int) -> None:
    if not db.get(Product, product_id):
        raise HTTPException(404, "상품을 찾을 수 없습니다.")
    _upsert_sales(db, month, {product_id: quantity})


def upload_sales(db: Session, month: str, file: UploadFile) -> dict:
    """엑셀에 있는 상품의 그 달 판매수량을 덮어쓴다. 같은 코드가 여러 줄이면 더한다"""
    rows = excel.read_rows(file, {"code": excel.CODE_HEADERS, "quantity": excel.QUANTITY_HEADERS})
    products = {
        product.code.lower(): product.id for product in db.query(Product).filter(Product.is_active)
    }
    quantities: dict[int, int] = defaultdict(int)
    unknown: dict[str, None] = {}
    errors = []
    for number, row in rows:
        code = row["code"]
        if not code:  # 합계 줄 등
            continue
        product_id = products.get(code.lower())
        if product_id is None:
            unknown[code] = None
            continue
        text = row["quantity"].replace(",", "")
        if not text:
            continue
        if not (text.isascii() and text.isdigit()) or int(text) > MAX_SALE:
            errors.append(f"{number}행 판매수량 오류({row['quantity'][:20]})")
            continue
        quantities[product_id] += int(text)
    excel.raise_row_errors(errors)
    if any(quantity > MAX_SALE for quantity in quantities.values()):
        raise HTTPException(400, "판매수량이 너무 큽니다.")
    _upsert_sales(db, month, quantities)
    return {"updated": len(quantities), "unknown_codes": list(unknown)}


def sales_template(db: Session, month: str) -> bytes:
    return excel.build_sheet(
        ["상품코드", "메뉴명", "판매수량"],
        [
            (sale["code"], sale["name"], sale["quantity"] or None)
            for sale in list_sales(db, month)
        ],
        [18, 36, 12],
    )
