from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

from app.modules.accounting.text import clean_lines, format_bank_account


def _lines(max_length: int):
    return Annotated[str, Field(max_length=max_length), AfterValidator(clean_lines)]


class DistributorRequest(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    # '○○은행 ' 이 붙어 길어져도 DB 칸(100자)을 넘지 않게 한다
    bank_account: Annotated[str, Field(max_length=90), AfterValidator(format_bank_account)] = ""
    manager: _lines(200) = ""
    email: _lines(500) = ""
    phone: _lines(200) = ""


class DistributorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    bank_account: str
    manager: str
    email: str
    phone: str


class DistributorUploadResponse(BaseModel):
    created: int
    updated: int
