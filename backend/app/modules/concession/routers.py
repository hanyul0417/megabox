from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_admin
from app.modules.concession import order_services, services, stock_excel
from app.modules.concession.excel import XLSX_MEDIA_TYPE
from app.modules.concession.schemas import (
    Month,
    OrderLineStatusRequest,
    OrderRequest,
    OrderResponse,
    ProductRequest,
    ProductResponse,
    ProductUploadResponse,
    ReceiptCreateRequest,
    ReceiptResponse,
    ReceiptUpdateRequest,
    ReceiveRequest,
    RecommendationResponse,
    SaleRequest,
    SaleResponse,
    SaleUploadResponse,
    StockItemRequest,
    StockItemResponse,
    StockMonthUpdate,
    StockSheetResponse,
    StockUploadResponse,
    VendorRequest,
    VendorResponse,
)

# 매점은 모든 기능이 관리자 전용
router = APIRouter(dependencies=[Depends(require_admin)])

NO_CONTENT = status.HTTP_204_NO_CONTENT
CREATED = status.HTTP_201_CREATED


def _xlsx(contents: bytes, filename: str) -> Response:
    return Response(
        contents,
        media_type=XLSX_MEDIA_TYPE,
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(filename)}"},
    )


# ── 업체 ──────────────────────────────────────────────────────────────────
@router.get("/vendors", response_model=list[VendorResponse], summary="업체 목록")
def list_vendors(db: Session = Depends(get_db)):
    return services.list_vendors(db)


@router.post("/vendors", response_model=VendorResponse, status_code=CREATED, summary="업체 추가")
def create_vendor(body: VendorRequest, db: Session = Depends(get_db)):
    return services.create_vendor(db, body.name)


@router.put("/vendors/{vendor_id}", status_code=NO_CONTENT, summary="업체 이름 변경")
def rename_vendor(vendor_id: int, body: VendorRequest, db: Session = Depends(get_db)):
    services.rename_vendor(db, vendor_id, body.name)


@router.delete("/vendors/{vendor_id}", status_code=NO_CONTENT, summary="업체 삭제")
def delete_vendor(vendor_id: int, db: Session = Depends(get_db)):
    services.delete_vendor(db, vendor_id)


# ── 재고 ──────────────────────────────────────────────────────────────────
@router.get("/items", response_model=list[StockItemResponse], summary="재고 품목 목록")
def list_items(db: Session = Depends(get_db)):
    return services.list_items(db)


@router.post("/items", status_code=NO_CONTENT, summary="재고 품목 추가")
def create_item(body: StockItemRequest, db: Session = Depends(get_db)):
    services.save_item(db, body)


@router.put("/items/{item_id}", status_code=NO_CONTENT, summary="재고 품목 수정")
def update_item(item_id: int, body: StockItemRequest, db: Session = Depends(get_db)):
    services.save_item(db, body, item_id)


@router.delete("/items/{item_id}", status_code=NO_CONTENT, summary="재고 품목 삭제")
def delete_item(item_id: int, db: Session = Depends(get_db)):
    services.delete_item(db, item_id)


@router.get("/stock", response_model=StockSheetResponse, summary="월 재고표")
def get_stock(month: Month, db: Session = Depends(get_db)):
    return services.get_stock(db, month)


@router.patch("/stock/{month}/{item_id}", status_code=NO_CONTENT, summary="월 재고 입력")
def update_stock_month(
    month: Month, item_id: int, body: StockMonthUpdate, db: Session = Depends(get_db)
):
    services.update_stock_month(db, month, item_id, body)


@router.get("/stock/template", summary="재고 엑셀 양식")
def stock_template(month: Month, db: Session = Depends(get_db)):
    return _xlsx(stock_excel.template(db, month), f"재고 등록 양식 {month}.xlsx")


@router.get("/stock/export", summary="재고표 엑셀 내보내기")
def export_stock(month: Month, db: Session = Depends(get_db)):
    return _xlsx(stock_excel.export(db, month), f"매점 재고 {month}.xlsx")


@router.post("/stock/upload", response_model=StockUploadResponse, summary="재고 엑셀 업로드")
def upload_stock(month: Month, file: UploadFile = File(...), db: Session = Depends(get_db)):
    return stock_excel.upload(db, month, file)


# ── 발주 ──────────────────────────────────────────────────────────────────
@router.get("/orders", response_model=list[OrderResponse], summary="발주 목록")
def list_orders(month: Month, db: Session = Depends(get_db)):
    return order_services.list_orders(db, month)


@router.get("/orders/pending", response_model=list[OrderResponse], summary="입고 대기 중인 발주")
def list_pending_orders(db: Session = Depends(get_db)):
    return order_services.list_pending(db)


@router.get(
    "/orders/recommendations", response_model=RecommendationResponse, summary="발주 추천"
)
def list_recommendations(db: Session = Depends(get_db)):
    return order_services.recommend(db)


@router.post("/orders", status_code=NO_CONTENT, summary="발주 등록")
def create_order(body: OrderRequest, db: Session = Depends(get_db)):
    order_services.save_order(db, body)


@router.put("/orders/{order_id}", status_code=NO_CONTENT, summary="발주 수정")
def update_order(order_id: int, body: OrderRequest, db: Session = Depends(get_db)):
    order_services.save_order(db, body, order_id)


@router.delete("/orders/{order_id}", status_code=NO_CONTENT, summary="발주 삭제")
def delete_order(order_id: int, db: Session = Depends(get_db)):
    order_services.delete_order(db, order_id)


@router.post("/order-lines/receive", status_code=NO_CONTENT, summary="발주 품목 입고 확인")
def receive_lines(body: ReceiveRequest, db: Session = Depends(get_db)):
    order_services.receive(db, body)


@router.put(
    "/order-lines/{line_id}/status", status_code=NO_CONTENT, summary="추후 입고 / 안 들어옴 처리"
)
def set_line_status(line_id: int, body: OrderLineStatusRequest, db: Session = Depends(get_db)):
    order_services.set_status(db, line_id, body)


# ── 입고 ──────────────────────────────────────────────────────────────────
@router.get("/receipts", response_model=list[ReceiptResponse], summary="입고 내역")
def list_receipts(month: Month, db: Session = Depends(get_db)):
    return services.list_receipts(db, month)


@router.post("/receipts", status_code=NO_CONTENT, summary="입고 등록")
def create_receipts(body: ReceiptCreateRequest, db: Session = Depends(get_db)):
    services.create_receipts(db, body)


@router.put("/receipts/{receipt_id}", status_code=NO_CONTENT, summary="입고 수정")
def update_receipt(receipt_id: int, body: ReceiptUpdateRequest, db: Session = Depends(get_db)):
    services.update_receipt(db, receipt_id, body)


@router.delete("/receipts/{receipt_id}", status_code=NO_CONTENT, summary="입고 삭제")
def delete_receipt(receipt_id: int, db: Session = Depends(get_db)):
    services.delete_receipt(db, receipt_id)


# ── 상품 ──────────────────────────────────────────────────────────────────
@router.get("/products", response_model=list[ProductResponse], summary="상품 목록")
def list_products(db: Session = Depends(get_db)):
    return services.list_products(db)


@router.post("/products", status_code=NO_CONTENT, summary="상품 추가")
def create_product(body: ProductRequest, db: Session = Depends(get_db)):
    services.create_product(db, body)


@router.get("/products/template", summary="상품 엑셀 양식")
def product_template():
    return _xlsx(services.product_template(), "상품 등록 양식.xlsx")


@router.post("/products/upload", response_model=ProductUploadResponse, summary="상품 엑셀 업로드")
def upload_products(file: UploadFile = File(...), db: Session = Depends(get_db)):
    return services.upload_products(db, file)


@router.put("/products/{product_id}", status_code=NO_CONTENT, summary="상품 수정")
def update_product(product_id: int, body: ProductRequest, db: Session = Depends(get_db)):
    services.update_product(db, product_id, body)


@router.delete("/products/{product_id}", status_code=NO_CONTENT, summary="상품 삭제")
def delete_product(product_id: int, db: Session = Depends(get_db)):
    services.delete_product(db, product_id)


# ── 판매 ──────────────────────────────────────────────────────────────────
@router.get("/sales", response_model=list[SaleResponse], summary="상품별 월 판매수량")
def list_sales(month: Month, db: Session = Depends(get_db)):
    return services.list_sales(db, month)


@router.get("/sales/template", summary="판매 엑셀 양식")
def sales_template(month: Month, db: Session = Depends(get_db)):
    return _xlsx(services.sales_template(db, month), f"판매수량 {month}.xlsx")


@router.post("/sales/upload", response_model=SaleUploadResponse, summary="판매 엑셀 업로드")
def upload_sales(
    month: Month, file: UploadFile = File(...), db: Session = Depends(get_db)
):
    return services.upload_sales(db, month, file)


@router.put("/sales/{month}/{product_id}", status_code=NO_CONTENT, summary="판매수량 입력")
def set_sale(month: Month, product_id: int, body: SaleRequest, db: Session = Depends(get_db)):
    services.set_sale(db, month, product_id, body.quantity)
