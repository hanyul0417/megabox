from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_admin
from app.modules.concession import services
from app.modules.concession.excel import XLSX_MEDIA_TYPE
from app.modules.concession.schemas import (
    Month,
    ProductRequest,
    ProductResponse,
    ProductUploadResponse,
    ReceiptCreateRequest,
    ReceiptResponse,
    ReceiptUpdateRequest,
    SaleRequest,
    SaleResponse,
    SaleUploadResponse,
    StockItemRequest,
    StockItemResponse,
    StockMonthUpdate,
    StockSheetResponse,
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


# ── 재고 ──────────────────────────────────────────────────────────────────
@router.get("/items", response_model=list[StockItemResponse], summary="재고 품목 목록")
def list_items(db: Session = Depends(get_db)):
    return services.list_items(db)


@router.post(
    "/items", response_model=StockItemResponse, status_code=CREATED, summary="재고 품목 추가"
)
def create_item(body: StockItemRequest, db: Session = Depends(get_db)):
    item = services.create_item(db, body)
    return {"id": item.id, "name": item.name, "unit": item.unit}


@router.put("/items/{item_id}", status_code=NO_CONTENT, summary="재고 품목 수정")
def update_item(item_id: int, body: StockItemRequest, db: Session = Depends(get_db)):
    services.update_item(db, item_id, body)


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
