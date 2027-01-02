from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_admin, get_current_user
from app.modules.auth.models import User
from app.modules.uniform import schemas, services

# 본인 확인용
router = APIRouter()

# /admin 아래에 등록한다
admin_router = APIRouter(dependencies=[Depends(get_current_admin)])


@router.get("/me", response_model=schemas.MyUniformOut, summary="내가 받은 유니폼")
def get_my_uniform(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return services.get_my_uniform(db, user)


@admin_router.get("/uniforms", response_model=list[schemas.UniformWithUserOut], summary="유니폼 목록 (크루·리더)")
def list_uniforms(
    include_left: bool = Query(False, description="반납하지 않은 퇴사자 포함"),
    db: Session = Depends(get_db),
):
    return services.list_uniforms(db, include_left)


@admin_router.delete(
    "/uniforms/returns/{return_id}", response_model=schemas.UniformWithUserOut, summary="유니폼 반납 취소"
)
def cancel_return(return_id: int, db: Session = Depends(get_db)):
    return services.cancel_return(db, return_id)


@admin_router.put("/uniforms/{user_id}", response_model=schemas.UniformWithUserOut, summary="유니폼 저장 (이전 화면)")
def upsert_uniform(user_id: int, body: schemas.UniformUpdate, db: Session = Depends(get_db)):
    return services.upsert_uniform(db, user_id, body)


@admin_router.put(
    "/uniforms/{user_id}/items", response_model=schemas.UniformWithUserOut, summary="유니폼 지급 (있으면 수정)"
)
def issue_item(user_id: int, body: schemas.IssueRequest, db: Session = Depends(get_db)):
    return services.issue_item(db, user_id, body)


@admin_router.delete(
    "/uniforms/{user_id}/items/{item}", response_model=schemas.UniformWithUserOut, summary="잘못 입력한 지급 삭제"
)
def remove_item(user_id: int, item: schemas.UniformItem, db: Session = Depends(get_db)):
    return services.remove_item(db, user_id, item)


@admin_router.post(
    "/uniforms/{user_id}/items/{item}/return", response_model=schemas.UniformWithUserOut, summary="유니폼 반납"
)
def return_item(
    user_id: int, item: schemas.UniformItem, body: schemas.ReturnRequest, db: Session = Depends(get_db)
):
    return services.return_item(db, user_id, item, body.returned_on)


@admin_router.get("/uniform-stock", response_model=list[schemas.UniformStockOut], summary="유니폼 재고 목록")
def list_stock(db: Session = Depends(get_db)):
    return services.list_stock(db)


@admin_router.put("/uniform-stock", response_model=list[schemas.UniformStockOut], summary="유니폼 재고 한 번에 수정")
def update_stocks(body: list[schemas.UniformStockBulkItem], db: Session = Depends(get_db)):
    return services.update_stocks(db, body)


@admin_router.put(
    "/uniform-stock/{item_key}", response_model=schemas.UniformStockOut, summary="유니폼 재고 수정 (이전 화면)"
)
def update_stock(item_key: str, body: schemas.UniformStockUpdate, db: Session = Depends(get_db)):
    stocks = services.update_stocks(
        db, [schemas.UniformStockBulkItem(item_key=item_key, quantity=body.quantity)]
    )
    return next(stock for stock in stocks if stock["item_key"] == item_key)
