from datetime import date
from decimal import Decimal
from typing import Annotated, Literal, Optional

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
Capacity = Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)]


# ── 업체 ──────────────────────────────────────────────────────────────────
class VendorRequest(BaseModel):
    name: Name


class VendorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


# ── 재고 ──────────────────────────────────────────────────────────────────
class ProductLinkRequest(BaseModel):
    product_id: int
    quantity: PositiveQuantity


class StockItemRequest(BaseModel):
    """수정할 때는 보낸 항목만 바꾼다"""

    name: Name
    vendor_id: Optional[int] = None  # 지정하지 않으면 '기타'
    unit: Unit = "EA"
    capacity: Optional[Capacity] = None
    pack_size: PositiveQuantity = Decimal(1)
    min_quantity: Optional[PositiveQuantity] = None  # NULL 이면 발주를 추천하지 않는다
    # 이 품목이 빠지는 상품과, 상품 1개를 팔 때 빠지는 수량
    products: Optional[list[ProductLinkRequest]] = Field(default=None, max_length=1000)
    apply_to_past: bool = False


class ProductLinkResponse(BaseModel):
    product_id: int
    code: str
    name: str
    quantity: float


class StockItemResponse(BaseModel):
    id: int
    vendor_id: int
    vendor_name: str
    name: str
    unit: str
    capacity: Optional[str]
    pack_size: float
    min_quantity: Optional[float]
    last_price: Optional[float]  # 최근 박스 단가
    products: list[ProductLinkResponse]


class StockRowResponse(BaseModel):
    item_id: int
    vendor_id: int
    vendor_name: str
    name: str
    unit: str
    capacity: Optional[str]
    pack_size: float
    product_count: int  # 연결된 상품 수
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


class StockUploadResponse(BaseModel):
    created: int
    updated: int


class StockMonthUpdate(BaseModel):
    """보낸 항목만 저장한다. null 을 보내면 자동 계산값으로 되돌린다"""

    opening_quantity: Optional[Quantity] = None
    waste_quantity: Optional[Quantity] = None
    actual_quantity: Optional[Quantity] = None
    unit_price: Optional[Price] = None


# ── 입고 ──────────────────────────────────────────────────────────────────
class ReceiptLine(BaseModel):
    item_id: int
    quantity: PositiveQuantity  # 박스 수
    pack_size: PositiveQuantity = Decimal(1)
    unit_price: Price


class ReceiptCreateRequest(BaseModel):
    received_date: date
    lines: list[ReceiptLine] = Field(min_length=1, max_length=500)


class ReceiptUpdateRequest(BaseModel):
    received_date: date
    quantity: PositiveQuantity
    pack_size: PositiveQuantity = Decimal(1)
    unit_price: Price


class ReceiptResponse(BaseModel):
    id: int
    item_id: int
    vendor_name: str
    item_name: str
    unit: str
    received_date: date
    quantity: float  # 박스 수
    pack_size: float
    unit_price: float  # 박스 단가
    amount: int
    order_line_id: Optional[int]


# ── 발주 ──────────────────────────────────────────────────────────────────
class OrderLineRequest(BaseModel):
    item_id: int
    quantity: PositiveQuantity
    pack_size: PositiveQuantity
    unit_price: Optional[Price] = None


class OrderRequest(BaseModel):
    vendor_id: int
    order_date: date
    lines: list[OrderLineRequest] = Field(min_length=1, max_length=500)


class OrderLineResponse(BaseModel):
    id: int
    item_id: int
    item_name: str
    unit: str
    quantity: float
    pack_size: float
    unit_price: Optional[float]
    received: float  # 들어온 박스 수
    remaining: float
    status: Literal["waiting", "later", "missing", "done"]
    expected_date: Optional[date]


class OrderResponse(BaseModel):
    id: int
    vendor_id: int
    vendor_name: str
    order_date: date
    lines: list[OrderLineResponse]


class RecommendedItem(BaseModel):
    item_id: int
    vendor_id: int
    vendor_name: str
    name: str
    unit: str
    capacity: Optional[str]
    pack_size: float
    stock: float  # 이번 달 실재고 (입력하지 않았으면 계산재고)
    incoming: float  # 발주했지만 아직 들어오지 않은 수량
    min_quantity: float
    boxes: int  # 최소 수량을 채우는 데 필요한 박스 수


class RecommendationResponse(BaseModel):
    configured: int  # 최소 수량을 정한 품목 수
    has_sales: bool  # 이번 달 판매수량을 넣었는지. 넣기 전이면 재고가 실제보다 많게 나온다
    items: list[RecommendedItem]


class ReceiveLine(BaseModel):
    line_id: int
    remaining: Decimal  # 화면에서 본 남은 박스 수. 그 사이 다른 관리자가 처리했으면 막는다
    quantity: PositiveQuantity
    pack_size: PositiveQuantity
    unit_price: Price
    # 덜 들어왔을 때 나머지 처리
    rest: Optional[Literal["later", "missing"]] = None
    expected_date: Optional[date] = None


class ReceiveRequest(BaseModel):
    received_date: date
    lines: list[ReceiveLine] = Field(min_length=1, max_length=500)


class OrderLineStatusRequest(BaseModel):
    status: Literal["waiting", "later", "missing"]
    expected_date: Optional[date] = None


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
