from typing import Annotated, Any, Literal, Self

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    computed_field,
    model_validator,
)

from app.modules.accounting.text import clean_lines, split_bank_account


def _lines(max_length: int):
    return Annotated[str, Field(max_length=max_length), AfterValidator(clean_lines)]


class DistributorRequest(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    settlement: Literal["monthly", "weekly"] = "monthly"
    # 주정산 시작 요일 0=월 ~ 6=일
    settlement_day: Annotated[int, Field(ge=0, le=6)] = 0
    # '은행' 이 붙어 길어져도 DB 칸(100자)을 넘지 않게 한다
    bank: Annotated[str, Field(max_length=90)] = ""
    account_number: Annotated[str, Field(max_length=90)] = ""
    manager: _lines(200) = ""
    email: _lines(500) = ""
    phone: _lines(200) = ""

    @model_validator(mode="before")
    @classmethod
    def _accept_joined_account(cls, data: Any) -> Any:
        # 새로고침하지 않은 예전 화면은 은행과 계좌번호를 bank_account 하나로 보낸다
        if isinstance(data, dict) and "bank_account" in data and "account_number" not in data:
            return data | {"account_number": data["bank_account"]}
        return data

    @model_validator(mode="after")
    def _split_bank_account(self) -> Self:
        self.bank, self.account_number = split_bank_account(self.bank, self.account_number)
        return self


class DistributorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    settlement: str
    settlement_day: int
    bank: str
    account_number: str
    manager: str
    email: str
    phone: str

    @computed_field(description="예전 화면용 — 은행과 계좌번호를 붙인 값")
    @property
    def bank_account(self) -> str:
        return f"{self.bank} {self.account_number}".strip()


class DistributorUploadResponse(BaseModel):
    created: int
    updated: int
