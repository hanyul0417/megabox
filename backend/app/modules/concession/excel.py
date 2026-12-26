"""매점 엑셀 업로드/양식"""

import io
from decimal import Decimal, InvalidOperation
from typing import Any, Iterable
from zipfile import BadZipFile

import openpyxl
from fastapi import HTTPException, UploadFile
from openpyxl.cell import WriteOnlyCell
from openpyxl.styles import Font
from openpyxl.utils import get_column_letter
from openpyxl.utils.exceptions import InvalidFileException

MAX_FILE_SIZE = 5 * 1024 * 1024
MAX_ROWS = 10_000
HEADER_SEARCH_ROWS = 20

XLSX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

# 앞에 있는 이름일수록 먼저 찾는다
CODE_HEADERS = ("상품코드", "메뉴코드", "코드")
NAME_HEADERS = ("메뉴명", "상품명")
QUANTITY_HEADERS = ("판매수량", "당월판매수량", "수량")


def cell_text(cell: Any) -> str:
    """셀 값을 글자로. 숫자로 저장된 상품코드(1001.0)와 0 채움 서식(0000)을 살린다"""
    value = cell.value
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    text = str(value).strip()
    number_format = getattr(cell, "number_format", None) or ""
    if isinstance(value, int) and number_format and set(number_format) == {"0"}:
        text = text.zfill(len(number_format))
    return text


def _find_columns(row: Iterable[Any], columns: dict[str, tuple[str, ...]]) -> dict[str, int]:
    titles = ["".join(cell_text(cell).split()) for cell in row]
    found = {}
    for key, names in columns.items():
        index = next((titles.index(name) for name in names if name in titles), None)
        if index is not None:
            found[key] = index
    return found


def read_rows(
    file: UploadFile,
    columns: dict[str, tuple[str, ...]],
    optional: dict[str, tuple[str, ...]] | None = None,
) -> list[tuple[int, dict[str, str]]]:
    """첫 시트에서 제목 줄을 찾아 (엑셀 행 번호, {열: 글자}) 목록으로 읽는다.

    optional 열은 없어도 되며, 파일에 없으면 빈 글자로 채운다.
    """
    contents = file.file.read(MAX_FILE_SIZE + 1)
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(400, "엑셀 파일은 5MB 이하만 가능합니다.")
    try:
        workbook = openpyxl.load_workbook(io.BytesIO(contents), read_only=True, data_only=True)
        sheet = workbook.worksheets[0]
        sheet.reset_dimensions()

        found: dict[str, int] = {}
        rows = []
        for number, row in enumerate(sheet.iter_rows(), start=1):
            if not found:
                if number > HEADER_SEARCH_ROWS:
                    break
                titles = _find_columns(row, columns)
                if len(titles) == len(columns):
                    found = titles | _find_columns(row, optional or {})
                continue
            values = {
                key: cell_text(row[index]) if index < len(row) else ""
                for key, index in found.items()
            }
            if any(values.values()):
                values |= {key: "" for key in optional or {} if key not in values}
                rows.append((number, values))
                if len(rows) > MAX_ROWS:
                    raise HTTPException(400, f"한 번에 {MAX_ROWS:,}줄까지 올릴 수 있습니다.")
    except HTTPException:
        raise
    except (BadZipFile, InvalidFileException, KeyError, ValueError, IndexError) as error:
        raise HTTPException(
            400, "엑셀 파일을 읽을 수 없습니다. xlsx 형식으로 저장해 올려 주세요."
        ) from error

    if not found:
        names = ", ".join(names[0] for names in columns.values())
        raise HTTPException(400, f"제목 줄을 찾을 수 없습니다. 첫 시트에 {names} 열이 필요합니다.")
    if not rows:
        raise HTTPException(400, "엑셀에 입력된 내용이 없습니다.")
    return rows


def parse_decimal(text: str, places: int = 3) -> Decimal | None:
    """0 이상 99,999,999 이하 숫자. 아니면 None. 엑셀의 소수 오차(0.30000000000000004)는 반올림한다"""
    try:
        value = Decimal(text.replace(",", "")).quantize(Decimal(1).scaleb(-places))
        return value if 0 <= value <= 99_999_999 else None
    except InvalidOperation:  # 숫자가 아니거나 NaN
        return None


def raise_row_errors(errors: list[str]) -> None:
    if errors:
        more = f" 외 {len(errors) - 5}건" if len(errors) > 5 else ""
        raise HTTPException(400, "엑셀을 확인해 주세요. " + ", ".join(errors[:5]) + more)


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
