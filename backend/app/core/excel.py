"""엑셀 업로드 읽기 (매점, 출력물 공용)"""

import io
from typing import Any, Iterable
from zipfile import BadZipFile

import openpyxl
from fastapi import HTTPException, UploadFile
from openpyxl.utils.exceptions import InvalidFileException

MAX_FILE_SIZE = 5 * 1024 * 1024
MAX_ROWS = 10_000
HEADER_SEARCH_ROWS = 20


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
    titles: list[str] = []
    for cell in row:
        title = "".join(cell_text(cell).split())
        # 같은 제목이 또 나오면 '영화명(2)' 로 구분한다
        titles.append(f"{title}(2)" if title and title in titles else title)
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


def raise_row_errors(errors: list[str]) -> None:
    if errors:
        more = f" 외 {len(errors) - 5}건" if len(errors) > 5 else ""
        raise HTTPException(400, "엑셀을 확인해 주세요. " + ", ".join(errors[:5]) + more)
