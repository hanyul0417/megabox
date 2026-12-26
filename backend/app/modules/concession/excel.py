"""매점 엑셀 업로드/양식"""

import io
from decimal import Decimal, InvalidOperation
from typing import Any, Iterable

import openpyxl
from openpyxl.cell import WriteOnlyCell
from openpyxl.styles import Font
from openpyxl.utils import get_column_letter

from app.core.excel import raise_row_errors, read_rows  # noqa: F401 — 매점 모듈이 excel.* 로 쓴다

XLSX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

# 앞에 있는 이름일수록 먼저 찾는다
CODE_HEADERS = ("상품코드", "메뉴코드", "코드")
NAME_HEADERS = ("메뉴명", "상품명")
QUANTITY_HEADERS = ("판매수량", "당월판매수량", "수량")


def parse_decimal(text: str, places: int = 3) -> Decimal | None:
    """0 이상 99,999,999 이하 숫자. 아니면 None. 엑셀의 소수 오차(0.30000000000000004)는 반올림한다"""
    try:
        value = Decimal(text.replace(",", "")).quantize(Decimal(1).scaleb(-places))
        return value if 0 <= value <= 99_999_999 else None
    except InvalidOperation:  # 숫자가 아니거나 NaN
        return None


def build_sheet(headers: list[str], rows: Iterable[Iterable[Any]], widths: list[int]) -> bytes:
    workbook = openpyxl.Workbook(write_only=True)
    sheet = workbook.create_sheet("Sheet1")
    for index, width in enumerate(widths):
        sheet.column_dimensions[get_column_letter(index + 1)].width = width
    # 직접 입력하는 상품코드의 앞자리 0이 사라지지 않도록 글자 서식으로 둔다
    sheet.column_dimensions["A"].number_format = "@"

    def make(value: Any, bold: bool = False):
        cell = WriteOnlyCell(sheet, value=value)
        if isinstance(value, str):
            cell.data_type = "s"  # '=' 로 시작하는 이름이 수식으로 실행되지 않게 한다
            cell.number_format = "@"
        if bold:
            cell.font = Font(bold=True)
        return cell

    sheet.append([make(header, bold=True) for header in headers])
    for row in rows:
        sheet.append([make(value) for value in row])
    buffer = io.BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()
