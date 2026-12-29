from collections import defaultdict
from datetime import date
from decimal import ROUND_HALF_UP, Decimal

from fastapi import HTTPException, UploadFile
from sqlalchemy.dialects.mysql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.config import now_kst
from app.modules.concession import excel, order_services
from app.modules.concession.models import (
    Product,
    ProductRecipe,
    ProductSale,
    RecipeComponent,
    StockItem,
    StockMonth,
    StockReceipt,
    Vendor,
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
DEFAULT_VENDOR = "기타"
# 처음 등록한 구성은 지난달 판매에도 적용한다
FIRST_MONTH = "0000-01"


def this_month() -> str:
    return now_kst().strftime("%Y-%m")


def month_range(month: str) -> tuple[date, date]:
    """[이번 달 1일, 다음 달 1일)"""
    year, number = map(int, month.split("-"))
    return date(year, number, 1), date(year + number // 12, number % 12 + 1, 1)


def won(quantity: Decimal, price: Decimal | None) -> int:
    return int((quantity * (price or ZERO)).quantize(Decimal(1), ROUND_HALF_UP))


# ── 업체 ──────────────────────────────────────────────────────────────────
def list_vendors(db: Session) -> list[Vendor]:
    get_or_create_vendor(db, DEFAULT_VENDOR)
    db.commit()
    vendors = db.query(Vendor).filter(Vendor.is_active).order_by(Vendor.name).all()
    return sorted(vendors, key=lambda vendor: vendor.name == DEFAULT_VENDOR)  # 기타는 맨 뒤


def get_or_create_vendor(db: Session, name: str) -> Vendor:
    vendor = db.query(Vendor).filter(Vendor.name == name).first()
    if vendor is None:
        vendor = Vendor(name=name)
        db.add(vendor)
        try:
            db.flush()
        except IntegrityError as error:
            db.rollback()
            raise HTTPException(409, "업체를 다시 저장해 주세요.") from error
    vendor.is_active = True
    return vendor


def get_vendor(db: Session, vendor_id: int) -> Vendor:
    vendor = db.get(Vendor, vendor_id)
    if not vendor or not vendor.is_active:
        raise HTTPException(404, "업체를 찾을 수 없습니다.")
    return vendor


def create_vendor(db: Session, name: str) -> Vendor:
    if db.query(Vendor.id).filter(Vendor.name == name, Vendor.is_active).first():
        raise HTTPException(409, "같은 이름의 업체가 이미 있습니다.")
    vendor = get_or_create_vendor(db, name)
    db.commit()
    db.refresh(vendor)
    return vendor


def rename_vendor(db: Session, vendor_id: int, name: str) -> None:
    vendor = get_vendor(db, vendor_id)
    if vendor.name == DEFAULT_VENDOR:
        raise HTTPException(400, f"'{DEFAULT_VENDOR}' 업체는 바꿀 수 없습니다.")
    if db.query(Vendor.id).filter(Vendor.name == name, Vendor.id != vendor_id).first():
        raise HTTPException(409, "이미 있거나 전에 쓰던 업체 이름입니다.")
    vendor.name = name
    db.commit()


def delete_vendor(db: Session, vendor_id: int) -> None:
    vendor = get_vendor(db, vendor_id)
    if vendor.name == DEFAULT_VENDOR:
        raise HTTPException(400, f"'{DEFAULT_VENDOR}' 업체는 삭제할 수 없습니다.")
    count = (
        db.query(StockItem)
        .filter(StockItem.vendor_id == vendor_id, StockItem.deleted_month.is_(None))
        .count()
    )
    if count:
        raise HTTPException(409, f"재고 품목 {count}개를 다른 업체로 옮기거나 먼저 삭제해 주세요.")
    vendor.is_active = False
    db.commit()


# ── 재고 품목 ─────────────────────────────────────────────────────────────
def _get_item(db: Session, item_id: int) -> StockItem:
    item = db.get(StockItem, item_id)
    if not item or item.deleted_month:
        raise HTTPException(404, "재고 품목을 찾을 수 없습니다.")
    return item


def check_items(db: Session, item_ids: list[int], vendor_id: int | None = None) -> None:
    query = db.query(StockItem).filter(
        StockItem.id.in_(item_ids), StockItem.deleted_month.is_(None)
    )
    if vendor_id is not None:
        query = query.filter(StockItem.vendor_id == vendor_id)
    if query.count() != len(set(item_ids)):
        raise HTTPException(400, "삭제되었거나 업체가 바뀐 재고 품목이 있습니다. 새로고침해 주세요.")


def _check_item_name(db: Session, name: str, except_id: int | None = None) -> None:
    query = db.query(StockItem.id).filter(
        StockItem.name == name, StockItem.deleted_month.is_(None)
    )
    if except_id is not None:
        query = query.filter(StockItem.id != except_id)
    if query.first():
        raise HTTPException(409, "같은 이름의 재고 품목이 이미 있습니다.")


def product_links(db: Session) -> dict[int, list[dict]]:
    """품목별로 연결된 상품 (이번 달 구성 기준)"""
    recipes = _load_recipes(db)
    month = this_month()
    links = defaultdict(list)
    for product in db.query(Product).filter(Product.is_active).order_by(Product.code):
        for component in _recipe_at(recipes[product.id], month):
            links[component.item_id].append(
                {
                    "product_id": product.id,
                    "code": product.code,
                    "name": product.name,
                    "quantity": component.quantity,
                }
            )
    return links


def list_items(db: Session) -> list[dict]:
    prices = dict(
        db.query(StockReceipt.item_id, StockReceipt.unit_price)
        .order_by(StockReceipt.received_date, StockReceipt.id)
        .all()
    )
    links = product_links(db)
    return [
        {
            "id": item.id,
            "vendor_id": item.vendor_id,
            "vendor_name": item.vendor.name,
            "name": item.name,
            "unit": item.unit,
            "capacity": item.capacity,
            "pack_size": item.pack_size,
            "min_quantity": item.min_quantity,
            "last_price": prices.get(item.id),
            "products": links[item.id],
        }
        for item in db.query(StockItem)
        .options(joinedload(StockItem.vendor))
        .filter(StockItem.deleted_month.is_(None))
        .order_by(StockItem.name)
    ]


def save_item(db: Session, body: StockItemRequest, item_id: int | None = None) -> None:
    values = body.model_dump(
        exclude_unset=item_id is not None, exclude={"products", "apply_to_past"}
    )
    if values.get("vendor_id") is None:
        values.pop("vendor_id", None)
        if item_id is None:
            values["vendor_id"] = get_or_create_vendor(db, DEFAULT_VENDOR).id
    else:
        get_vendor(db, values["vendor_id"])
    if "capacity" in values:
        values["capacity"] = values["capacity"] or None

    item = StockItem() if item_id is None else _get_item(db, item_id)
    _check_item_name(db, body.name, item_id)
    for key, value in values.items():
        setattr(item, key, value)
    if item_id is None:
        db.add(item)
        db.flush()
    if body.products is not None:
        wanted = {link.product_id: link.quantity for link in body.products}
        if len(wanted) != len(body.products):
            raise HTTPException(400, "같은 상품이 두 번 연결되어 있습니다.")
        save_product_links(db, {item.id: wanted}, body.apply_to_past)
    db.commit()


def save_product_links(
    db: Session, links: dict[int, dict[int, Decimal]], apply_to_past: bool = False
) -> None:
    """{품목: {상품: 차감 수량}} 대로 상품 구성을 맞춘다. 상품의 다른 품목 구성은 그대로 둔다"""
    product_ids = [i for (i,) in db.query(Product.id).filter(Product.is_active)]
    if not set().union(*links.values()) <= set(product_ids):
        raise HTTPException(400, "삭제되었거나 없는 상품이 있습니다.")
    recipes = _load_recipes(db)
    month = this_month()
    for product_id in product_ids:
        current = {c.item_id: c.quantity for c in _recipe_at(recipes[product_id], month)}
        wanted = {i: q for i, q in current.items() if i not in links}
        wanted |= {i: products[product_id] for i, products in links.items() if product_id in products}
        if wanted != current or links.keys() & current.keys():
            _save_recipe(db, product_id, wanted, recipes[product_id], apply_to_past)


def delete_item(db: Session, item_id: int) -> None:
    """이번 달부터 재고표에서 뺀다. 지난달까지의 기록은 남는다"""
    item = _get_item(db, item_id)
    used = product_links(db)[item_id]
    if used:
        more = f" 외 {len(used) - 1}개" if len(used) > 1 else ""
        raise HTTPException(409, f"'{used[0]['name']}'{more} 상품과의 연결을 먼저 빼 주세요.")
    if order_services.has_pending(db, item_id):
        raise HTTPException(409, "입고를 기다리는 발주가 있습니다. 입고 메뉴에서 먼저 처리해 주세요.")
    item.deleted_month = this_month()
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
    입고수량 = 박스 수 x 박스당 수량, 입고단가 = 박스 단가 / 박스당 수량 (개당)
    입고단가는 직접 수정한 값 > 그 달 마지막 입고단가 > 지난달 단가 순으로 쓴다
    """
    _, end = month_range(month)

    receipts = defaultdict(list)
    for item_id, received, boxes, pack_size, box_price in (
        db.query(
            StockReceipt.item_id,
            StockReceipt.received_date,
            StockReceipt.quantity,
            StockReceipt.pack_size,
            StockReceipt.unit_price,
        )
        .filter(StockReceipt.received_date < end)
        .order_by(StockReceipt.received_date, StockReceipt.id)
    ):
        receipts[item_id, received.strftime("%Y-%m")].append(
            (boxes * pack_size, box_price / pack_size, won(boxes, box_price))
        )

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

    links = product_links(db)
    rows = []
    for item in (
        db.query(StockItem).options(joinedload(StockItem.vendor)).order_by(StockItem.name)
    ):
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
            received = sum((quantity for quantity, _, _ in lines), ZERO)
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
                "received_amount": sum(amount for _, _, amount in lines),
            }
            closing = expected if actual is None else actual
            last_price = price
        row["stock_amount"] = won(closing, last_price)

        # 삭제한 품목은 지난달 표에 기록이 있을 때만 보여준다
        if item.deleted_month and not (
            row["opening"] or row["received"] or row["sold"] or row["waste"] or closing
        ):
            continue
        rows.append(
            {
                "item_id": item.id,
                "vendor_id": item.vendor_id,
                "vendor_name": item.vendor.name,
                "name": item.name,
                "unit": item.unit,
                "capacity": item.capacity,
                "pack_size": item.pack_size,
                "min_quantity": item.min_quantity,
                "product_count": len(links[item.id]),
                **row,
            }
        )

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
        "vendor_name": receipt.item.vendor.name,
        "item_name": receipt.item.name,
        "unit": receipt.item.unit,
        "received_date": receipt.received_date,
        "quantity": receipt.quantity,
        "pack_size": receipt.pack_size,
        "unit_price": receipt.unit_price,
        "amount": won(receipt.quantity, receipt.unit_price),
        "order_line_id": receipt.order_line_id,
    }


def _get_receipt(db: Session, receipt_id: int) -> StockReceipt:
    receipt = db.get(StockReceipt, receipt_id)
    if not receipt:
        raise HTTPException(404, "입고 내역을 찾을 수 없습니다.")
    return receipt


def list_receipts(db: Session, month: str) -> list[dict]:
    start, end = month_range(month)
    return [
        _receipt_response(receipt)
        for receipt in db.query(StockReceipt)
        .options(joinedload(StockReceipt.item).joinedload(StockItem.vendor))
        .filter(StockReceipt.received_date >= start, StockReceipt.received_date < end)
        .order_by(StockReceipt.received_date.desc(), StockReceipt.id.desc())
    ]


def create_receipts(db: Session, body: ReceiptCreateRequest) -> None:
    check_items(db, [line.item_id for line in body.lines])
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
    month = this_month()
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
    db: Session,
    product_id: int,
    wanted: dict[int, Decimal],
    recipes: list[ProductRecipe],
    apply_to_past: bool,
) -> None:
    month = this_month()
    current = {c.item_id: c.quantity for c in _recipe_at(recipes, month)}
    if wanted == current and not (apply_to_past and len(recipes) > 1):
        return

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


def _save_components(
    db: Session, product_id: int, components: list[ComponentRequest], apply_to_past: bool
) -> None:
    wanted = {component.item_id: component.quantity for component in components}
    if len(wanted) != len(components):
        raise HTTPException(400, "같은 재고 품목이 두 번 들어 있습니다.")
    if wanted:
        check_items(db, list(wanted))
    _save_recipe(db, product_id, wanted, _load_recipes(db)[product_id], apply_to_past)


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
    _save_components(db, product.id, body.components, body.apply_to_past)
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
    _save_components(db, product_id, body.components, body.apply_to_past)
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
