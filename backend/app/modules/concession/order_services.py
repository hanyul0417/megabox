from collections import defaultdict
from decimal import ROUND_CEILING, Decimal

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload, selectinload

from app.modules.concession import services
from app.modules.concession.models import OrderLine, ProductSale, PurchaseOrder, StockReceipt
from app.modules.concession.schemas import (
    OrderLineStatusRequest,
    OrderRequest,
    ReceiveRequest,
)

ZERO = Decimal(0)
ALREADY_HANDLED = "다른 관리자가 먼저 처리한 품목이 있습니다. 새로고침 후 다시 확인해 주세요."


def _received(db: Session, line_ids: list[int]) -> dict[int, Decimal]:
    """발주 품목별로 지금까지 들어온 박스 수"""
    if not line_ids:
        return {}
    return dict(
        db.query(StockReceipt.order_line_id, func.sum(StockReceipt.quantity))
        .filter(StockReceipt.order_line_id.in_(line_ids))
        .group_by(StockReceipt.order_line_id)
        .all()
    )


def _pending_lines(db: Session):
    received = (
        db.query(
            StockReceipt.order_line_id.label("line_id"),
            func.sum(StockReceipt.quantity).label("quantity"),
        )
        .filter(StockReceipt.order_line_id.isnot(None))
        .group_by(StockReceipt.order_line_id)
        .subquery()
    )
    return (
        db.query(OrderLine)
        .outerjoin(received, received.c.line_id == OrderLine.id)
        .filter(
            OrderLine.status != "missing",
            OrderLine.quantity > func.coalesce(received.c.quantity, 0),
        )
    )


def has_pending(db: Session, item_id: int) -> bool:
    return _pending_lines(db).filter(OrderLine.item_id == item_id).first() is not None


def _responses(db: Session, orders: list[PurchaseOrder], only_ids: set[int] | None = None):
    received = _received(db, [line.id for order in orders for line in order.lines])

    def line_response(line: OrderLine) -> dict:
        done = received.get(line.id, ZERO)
        remaining = max(line.quantity - done, ZERO)
        return {
            "id": line.id,
            "item_id": line.item_id,
            "item_name": line.item.name,
            "unit": line.item.unit,
            "quantity": line.quantity,
            "pack_size": line.pack_size,
            "unit_price": line.unit_price,
            "received": done,
            "remaining": remaining,
            "status": line.status if remaining else "done",
            "expected_date": line.expected_date if remaining else None,
        }

    return [
        {
            "id": order.id,
            "vendor_id": order.vendor_id,
            "vendor_name": order.vendor.name,
            "order_date": order.order_date,
            "lines": [
                line_response(line)
                for line in order.lines
                if only_ids is None or line.id in only_ids
            ],
        }
        for order in orders
    ]


def _orders(db: Session):
    return db.query(PurchaseOrder).options(
        joinedload(PurchaseOrder.vendor),
        selectinload(PurchaseOrder.lines).joinedload(OrderLine.item),
    )


def list_orders(db: Session, month: str) -> list[dict]:
    start, end = services.month_range(month)
    orders = (
        _orders(db)
        .filter(PurchaseOrder.order_date >= start, PurchaseOrder.order_date < end)
        .order_by(PurchaseOrder.order_date.desc(), PurchaseOrder.id.desc())
        .all()
    )
    return _responses(db, orders)


def list_pending(db: Session) -> list[dict]:
    """아직 들어오지 않은 품목이 있는 발주 (월과 상관없이 오래된 순)"""
    lines = _pending_lines(db).all()
    orders = (
        _orders(db)
        .filter(PurchaseOrder.id.in_({line.order_id for line in lines}))
        .order_by(PurchaseOrder.order_date, PurchaseOrder.id)
        .all()
    )
    return _responses(db, orders, {line.id for line in lines})


def recommend(db: Session) -> dict:
    """재고와 입고 예정을 더해도 최소 수량보다 적은 품목과, 채우는 데 필요한 박스 수"""
    month = services.this_month()
    rows = [row for row in services.get_stock(db, month)["rows"] if row["min_quantity"]]

    lines = _pending_lines(db).all()
    received = _received(db, [line.id for line in lines])
    incoming: dict[int, Decimal] = defaultdict(lambda: ZERO)
    for line in lines:
        incoming[line.item_id] += (line.quantity - received.get(line.id, ZERO)) * line.pack_size

    items = []
    for row in rows:
        stock = row["expected"] if row["actual_input"] is None else row["actual_input"]
        coming = incoming[row["item_id"]]
        shortage = row["min_quantity"] - stock - coming
        if shortage > 0:
            boxes = (shortage / row["pack_size"]).to_integral_value(ROUND_CEILING)
            items.append({**row, "stock": stock, "incoming": coming, "boxes": int(boxes)})
    has_sales = db.query(ProductSale).filter(
        ProductSale.month == month, ProductSale.quantity > 0
    )
    return {
        "configured": len(rows),
        "has_sales": has_sales.first() is not None,
        "items": items,
    }


def _get_editable_order(db: Session, order_id: int) -> PurchaseOrder:
    order = db.get(PurchaseOrder, order_id)
    if not order:
        raise HTTPException(404, "발주를 찾을 수 없습니다.")
    # 확인하는 사이 입고 처리되지 않도록 잠근다
    lines = db.query(OrderLine).filter(OrderLine.order_id == order_id).with_for_update().all()
    if _received(db, [line.id for line in lines]):
        raise HTTPException(409, "이미 들어온 품목이 있는 발주는 수정하거나 삭제할 수 없습니다.")
    return order


def save_order(db: Session, body: OrderRequest, order_id: int | None = None) -> None:
    item_ids = [line.item_id for line in body.lines]
    if len(set(item_ids)) != len(item_ids):
        raise HTTPException(400, "같은 품목이 두 번 들어 있습니다.")
    order = PurchaseOrder() if order_id is None else _get_editable_order(db, order_id)
    services.get_vendor(db, body.vendor_id)
    services.check_items(db, item_ids, body.vendor_id)
    order.vendor_id = body.vendor_id
    order.order_date = body.order_date
    order.lines = [OrderLine(status="waiting", **line.model_dump()) for line in body.lines]
    db.add(order)
    db.commit()


def delete_order(db: Session, order_id: int) -> None:
    db.delete(_get_editable_order(db, order_id))
    db.commit()


def receive(db: Session, body: ReceiveRequest) -> None:
    """들어온 만큼 입고 내역을 만든다. 하나라도 문제가 있으면 전부 저장하지 않는다"""
    line_ids = [line.line_id for line in body.lines]
    # 두 관리자가 동시에 눌러도 두 번 입고되지 않게 잠근다
    lines = {
        line.id: line
        for line in db.query(OrderLine)
        .filter(OrderLine.id.in_(line_ids))
        .order_by(OrderLine.id)
        .with_for_update()
    }
    if len(lines) != len(line_ids):
        raise HTTPException(409, ALREADY_HANDLED)
    received = _received(db, line_ids)

    for data in body.lines:
        line = lines[data.line_id]
        remaining = line.quantity - received.get(line.id, ZERO)
        if line.status == "missing" or remaining <= 0 or remaining != data.remaining:
            raise HTTPException(409, ALREADY_HANDLED)
        is_short = data.quantity < remaining
        if is_short and data.rest is None:
            raise HTTPException(400, "덜 들어온 품목의 나머지를 어떻게 할지 골라 주세요.")
        db.add(
            StockReceipt(
                item_id=line.item_id,
                order_line_id=line.id,
                received_date=body.received_date,
                quantity=data.quantity,
                pack_size=data.pack_size,
                unit_price=data.unit_price,
            )
        )
        line.status = data.rest if is_short else "waiting"
        line.expected_date = data.expected_date if line.status == "later" else None
    db.commit()


def set_status(db: Session, line_id: int, body: OrderLineStatusRequest) -> None:
    line = db.query(OrderLine).filter(OrderLine.id == line_id).with_for_update().first()
    if not line:
        raise HTTPException(404, "발주 품목을 찾을 수 없습니다.")
    if line.quantity <= _received(db, [line_id]).get(line_id, ZERO):
        raise HTTPException(409, ALREADY_HANDLED)
    line.status = body.status
    line.expected_date = body.expected_date if body.status == "later" else None
    db.commit()
