from sqlalchemy import (
    Boolean,
    Column,
    Date,
    ForeignKey,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.core.config import CreatedAtMixin
from app.core.database import Base

# 옥수수 0.25kg 처럼 소수로 관리하는 품목이 있어 수량은 소수 3자리까지 저장한다
Quantity = Numeric(12, 3)
Price = Numeric(12, 2)


class StockItem(CreatedAtMixin, Base):
    """재고 품목 (상품을 팔면 차감되는 재료·물품)"""

    __tablename__ = "concession_stock_item"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, comment="품목명")
    unit = Column(String(20), nullable=False, default="개", comment="단위")
    deleted_month = Column(
        String(7), nullable=True, comment="삭제한 월(YYYY-MM). 이 달부터 재고표에서 빠진다"
    )


class StockReceipt(CreatedAtMixin, Base):
    """입고 내역"""

    __tablename__ = "concession_receipt"

    id = Column(Integer, primary_key=True, index=True)
    item_id = Column(Integer, ForeignKey("concession_stock_item.id"), nullable=False)
    received_date = Column(Date, nullable=False, index=True, comment="입고일")
    quantity = Column(Quantity, nullable=False, comment="입고 수량")
    unit_price = Column(Price, nullable=False, comment="입고 단가")

    item = relationship(StockItem)


class StockMonth(Base):
    """품목별 월 입력값. NULL 은 자동 계산값을 쓴다는 뜻"""

    __tablename__ = "concession_stock_month"

    item_id = Column(Integer, ForeignKey("concession_stock_item.id"), primary_key=True)
    month = Column(String(7), primary_key=True, comment="YYYY-MM")
    opening_quantity = Column(Quantity, nullable=True, comment="전월재고 (직접 입력)")
    waste_quantity = Column(Quantity, nullable=True, comment="폐기 수량")
    actual_quantity = Column(Quantity, nullable=True, comment="실재고 (직접 센 수량)")
    unit_price = Column(Price, nullable=True, comment="입고단가 (직접 수정)")


class Product(CreatedAtMixin, Base):
    """판매 상품"""

    __tablename__ = "concession_product"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(50), nullable=False, unique=True, comment="상품코드")
    name = Column(String(100), nullable=False, comment="메뉴명")
    is_active = Column(Boolean, nullable=False, default=True, comment="삭제하면 False")


class ProductRecipe(Base):
    """상품 구성. 구성을 바꿔도 지난달 재고가 달라지지 않도록 적용 시작 월별로 남긴다"""

    __tablename__ = "concession_recipe"
    __table_args__ = (UniqueConstraint("product_id", "start_month", name="uq_concession_recipe"),)

    id = Column(Integer, primary_key=True)
    product_id = Column(Integer, ForeignKey("concession_product.id"), nullable=False)
    start_month = Column(String(7), nullable=False, comment="적용 시작 월(YYYY-MM)")

    components = relationship(
        "RecipeComponent",
        cascade="all, delete-orphan",
        order_by="RecipeComponent.id",
    )


class RecipeComponent(Base):
    """상품 1개를 팔 때 차감되는 품목과 수량"""

    __tablename__ = "concession_recipe_component"

    id = Column(Integer, primary_key=True)
    recipe_id = Column(Integer, ForeignKey("concession_recipe.id"), nullable=False)
    item_id = Column(Integer, ForeignKey("concession_stock_item.id"), nullable=False)
    quantity = Column(Quantity, nullable=False)


class ProductSale(Base):
    """상품별 월 판매 수량"""

    __tablename__ = "concession_sale"

    product_id = Column(Integer, ForeignKey("concession_product.id"), primary_key=True)
    month = Column(String(7), primary_key=True, comment="YYYY-MM")
    quantity = Column(Integer, nullable=False)
