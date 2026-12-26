from datetime import date
from decimal import Decimal
from typing import Annotated, Optional

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

MONTH_PATTERN = r"^20\d{2}-(0[1-9]|1[0-2])$"
MAX_SALE = 99_999_999

Month = Annotated[str, StringConstraints(pattern=MONTH_PATTERN)]
Quantity = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=3)]
PositiveQuantity = Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=3)]
Price = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=2)]


def _text(max_length: int):
    return Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=max_length)
    ]


Name = _text(100)
Code = _text(50)
Unit = _text(20)


# ── 재고 ──────────────────────────────────────────────────────────────────
class StockItemRequest(BaseModel):
    name: Name
    unit: Unit = "개"


class StockItemResponse(BaseModel):
    id: int
    name: str
    unit: str
    last_price: Optional[float] = None


class StockRowResponse(BaseModel):
    item_id: int
    name: str
    unit: str
    opening: float
    opening_auto: float
    opening_input: Optional[float]
    received: float
    sold: float
    waste: float
    expected: float  # 전월재고 + 입고 - 판매 - 폐기
    actual_input: Optional[float]
    difference: Optional[float]  # 실재고 - 계산재고 (실재고를 입력했을 때만)
    unit_price: Optional[float]
    unit_price_auto: Optional[float]
    unit_price_input: Optional[float]
    received_amount: int
    stock_amount: int  # 실재고(없으면 계산재고) x 입고단가


class StockSheetResponse(BaseModel):
    rows: list[StockRowResponse]
    unlinked_products: list[str]  # 팔렸지만 구성이 없어 차감하지 못한 상품


class StockMonthUpdate(BaseModel):
    """보낸 항목만 저장한다. null 을 보내면 자동 계산값으로 되돌린다"""

    opening_quantity: Optional[Quantity] = None
    waste_quantity: Optional[Quantity] = None
    actual_quantity: Optional[Quantity] = None
    unit_price: Optional[Price] = None


# ── 입고 ──────────────────────────────────────────────────────────────────
class ReceiptLine(BaseModel):
    item_id: int
    quantity: PositiveQuantity
    unit_price: Price


class ReceiptCreateRequest(BaseModel):
    received_date: date
    lines: list[ReceiptLine] = Field(min_length=1, max_length=200)


class ReceiptUpdateRequest(BaseModel):
    received_date: date
    quantity: PositiveQuantity
    unit_price: Price


class ReceiptResponse(BaseModel):
    id: int
    item_id: int
    item_name: str
    unit: str
    received_date: date
    quantity: float
    unit_price: float
    amount: int


# ── 상품 ──────────────────────────────────────────────────────────────────
class ComponentRequest(BaseModel):
    item_id: int
    quantity: PositiveQuantity


class ProductRequest(BaseModel):
    code: Code
    name: Name
    components: list[ComponentRequest] = Field(default_factory=list, max_length=50)
    # True: 지난달 기록까지 새 구성으로 다시 계산 / False: 이번 달부터 적용
    apply_to_past: bool = False


class ComponentResponse(BaseModel):
    item_id: int
    name: str
    unit: str
    quantity: float


class ProductResponse(BaseModel):
    id: int
    code: str
    name: str
    components: list[ComponentResponse]


class ProductUploadResponse(BaseModel):
    created: int
    updated: int


# ── 판매 ──────────────────────────────────────────────────────────────────
class SaleRequest(BaseModel):
    quantity: int = Field(ge=0, le=MAX_SALE)


class SaleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_id: int
    code: str
    name: str
    quantity: int
    has_recipe: bool


class SaleUploadResponse(BaseModel):
    updated: int
    unknown_codes: list[str]
