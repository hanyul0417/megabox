"""근로계약서와 사직서 PDF (A4 세로)"""

import io
import secrets
from datetime import datetime
from typing import Optional
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.pdfencrypt import StandardEncryption
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Image,
    KeepTogether,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.modules.contract.document import DAY_NAMES

FONT = "NanumGothic"
BOLD = "NanumGothicBold"
_FONT_DIR = "/usr/share/fonts/truetype/nanum"
WIDTH = A4[0] - 36 * mm
LINE = colors.HexColor("#8A8F98")
SHADE = colors.HexColor("#F2F3F5")
GRAY = colors.HexColor("#555B65")


def _register_fonts() -> None:
    if FONT not in pdfmetrics.getRegisteredFontNames():
        pdfmetrics.registerFont(TTFont(FONT, f"{_FONT_DIR}/NanumGothic.ttf"))
    if BOLD not in pdfmetrics.getRegisteredFontNames():
        pdfmetrics.registerFont(TTFont(BOLD, f"{_FONT_DIR}/NanumGothicBold.ttf"))


def _style(size: float = 9, bold: bool = False, align: int = 0, **options) -> ParagraphStyle:
    return ParagraphStyle(
        "contract",
        fontName=BOLD if bold else FONT,
        fontSize=size,
        leading=size * 1.55,
        alignment=align,
        **options,
    )


def _p(text: str, *args, **options) -> Paragraph:
    return Paragraph(escape(text), _style(*args, **options))


def format_date(value: str) -> str:
    year, month, day = value.split("-")
    return f"{year}년 {int(month)}월 {int(day)}일"


def format_hours(minutes: int) -> str:
    hours, rest = divmod(minutes, 60)
    return f"{hours}시간" + (f" {rest}분" if rest else "")


def _image(png: Optional[bytes], width: float, height: float):
    if not png:
        return ""
    return Image(io.BytesIO(png), width=width, height=height, kind="proportional")


def _grid(rows, widths, *extra, **options) -> Table:
    table = Table(rows, colWidths=widths, **options)
    table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.5, LINE),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                *extra,
            ]
        )
    )
    return table


def _parties(document: dict) -> Table:
    company, worker = document["company"], document["worker"]

    def row(party, *cells):
        return [_p(party, bold=True, align=1)] + [
            _p(cell, bold=index % 2 == 0, align=1 if index % 2 == 0 else 0)
            for index, cell in enumerate(cells)
        ]

    rows = [
        row("사업주", "사업체명", company["name"], "대표자", company["ceo"]),
        row("", "소재지", company["address"], "대표전화", company["phone"]),
        row("근로자", "성명", worker["name"], "생년월일", format_date(worker["birth_date"])),
        row("", "주소", worker["address"], "연락처", worker["phone"]),
    ]
    return _grid(
        rows,
        [16 * mm, 19 * mm, WIDTH - 88 * mm, 19 * mm, 34 * mm],
        ("SPAN", (0, 0), (0, 1)),
        ("SPAN", (0, 2), (0, 3)),
        ("BACKGROUND", (0, 0), (1, -1), SHADE),
        ("BACKGROUND", (3, 0), (3, -1), SHADE),
    )


def _article(article: dict) -> list:
    flow = [_p(f"{article['no']} ({article['title']})", 9.5, True, spaceBefore=6, spaceAfter=1)]
    for item in article["items"]:
        prefix = f"{item['no']} " if item["no"] else ""
        flow.append(_p(prefix + item["text"], 8.8, leftIndent=4 * mm))
        flow += [
            _p(f"* {note}", 8.3, leftIndent=8 * mm, textColor=GRAY) for note in item["notes"]
        ]
    return flow


def _schedule(document: dict, seal: bytes, signature: Optional[bytes]) -> Table:
    schedule = document["schedule"]
    by_day = {day["day"]: day for day in schedule["days"]}
    label, cell = 24 * mm, (WIDTH - 24 * mm) / 7

    def head(text):
        return _p(text, bold=True, align=1)

    def per_day(value):
        return [_p(value(by_day[i]) if i in by_day else "-", 8.3, align=1) for i in range(7)]

    off = schedule["weekly_off"]
    end = schedule["end_date"]
    period = f"{format_date(schedule['start_date'])}부터 " + (
        f"{format_date(end)}까지" if end else "(기간의 정함 없음)"
    )
    rows = [
        [head("근로계약기간"), _p(period, align=1), "", "", "", head("주휴일"), "", ""],
        [head("구분")] + [head(name) for name in DAY_NAMES],
        [head("근로시간")] + per_day(lambda day: format_hours(day["minutes"])),
        [head("시업")] + per_day(lambda day: day["start"]),
        [head("종업")] + per_day(lambda day: day["end"]),
        [head("휴게시간")]
        + per_day(
            lambda day: f"{day['break_start']} ~ {day['break_end']}" if day["break_start"] else "-"
        ),
        [head("1주 근로시간"), _p(format_hours(schedule["weekly_minutes"])), *[""] * 6],
        [
            head("적용시작일"),
            _p(format_date(schedule["effective_date"]), align=1),
            "",
            head("사업주서명"),
            _image(seal, 15 * mm, 15 * mm),
            head("근로자서명"),
            _image(signature, 2 * cell - 6 * mm, 15 * mm),
            "",
        ],
    ]
    rows[0][6] = _p("-" if off is None else f"{DAY_NAMES[off]}요일", align=1)
    return _grid(
        rows,
        [label] + [cell] * 7,
        ("SPAN", (1, 0), (4, 0)),
        ("SPAN", (6, 0), (7, 0)),
        ("SPAN", (1, 6), (7, 6)),
        ("SPAN", (1, 7), (2, 7)),
        ("SPAN", (6, 7), (7, 7)),
        ("BACKGROUND", (0, 0), (0, -1), SHADE),
        ("BACKGROUND", (5, 0), (5, 0), SHADE),
        ("BACKGROUND", (0, 1), (-1, 1), SHADE),
        ("BACKGROUND", (3, 7), (3, 7), SHADE),
        ("BACKGROUND", (5, 7), (5, 7), SHADE),
        ("ALIGN", (0, 7), (-1, 7), "CENTER"),
        ("LEFTPADDING", (1, 1), (-1, -1), 2),
        ("RIGHTPADDING", (1, 1), (-1, -1), 2),
    )


def _signatures(
    document: dict, seal: bytes, signature: Optional[bytes], signed_at: Optional[datetime]
) -> KeepTogether:
    company, worker = document["company"], document["worker"]
    signed_on = format_date(signed_at.date().isoformat()) if signed_at else "서명 전"
    half = WIDTH / 2

    def party(lines, image):
        table = Table([[[_p(line) for line in lines], image]], colWidths=[half - 36 * mm, 30 * mm])
        table.setStyle(
            TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("ALIGN", (1, 0), (1, 0), "CENTER")])
        )
        return table

    rows = [
        [_p("사업주", bold=True, align=1), _p("근로자", bold=True, align=1)],
        [
            party(
                [company["name"], company["address"], f"대표자 : {company['ceo']} (인)"],
                _image(seal, 22 * mm, 20 * mm),
            ),
            party(
                [
                    f"성명 : {worker['name']} (서명)",
                    f"연락처 : {worker['phone']}",
                    f"주소 : {worker['address']}",
                ],
                _image(signature, 28 * mm, 20 * mm),
            ),
        ],
    ]
    return KeepTogether(
        [
            Spacer(1, 6 * mm),
            _p(signed_on, 10.5, True, align=1),
            Spacer(1, 3 * mm),
            _grid(rows, [half, half], ("BACKGROUND", (0, 0), (-1, 0), SHADE)),
        ]
    )


def _render(number: str, document: dict, story: list, signed_at: Optional[datetime]) -> bytes:
    buffer = io.BytesIO()
    template = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=15 * mm,
        bottomMargin=16 * mm,
        title=f"{document['title']} {document['worker']['name']}",
        author=document["company"]["name"],
        # 내려받은 파일도 고칠 수 없게 읽기 전용으로 만든다
        encrypt=StandardEncryption(
            "", secrets.token_hex(16), canModify=0, canAnnotate=0, canCopy=1, strength=128
        ),
    )

    def footer(canvas, doc):
        canvas.saveState()
        canvas.setFont(FONT, 7.5)
        canvas.setFillColor(GRAY)
        canvas.drawString(18 * mm, 9 * mm, number)
        canvas.drawRightString(A4[0] - 18 * mm, 9 * mm, f"{doc.page}쪽")
        if not signed_at:
            canvas.drawCentredString(A4[0] / 2, 9 * mm, "서명 전 확인용")
        canvas.restoreState()

    template.build(story, onFirstPage=footer, onLaterPages=footer)
    return buffer.getvalue()


def _sign_record(number: str, signed_at: datetime, signed_ip: str, signed_agent: str) -> list:
    record = [
        f"전자서명 기록 · 문서번호 {number}",
        f"서명 시각 {signed_at:%Y-%m-%d %H:%M:%S} (한국시간) · 접속 IP {signed_ip}",
        f"기기 {signed_agent}",
    ]
    return [Spacer(1, 6 * mm), KeepTogether([_p(line, 7.5, textColor=GRAY) for line in record])]


def build_pdf(
    *,
    number: str,
    document: dict,
    seal: bytes,
    signature: Optional[bytes] = None,
    signed_at: Optional[datetime] = None,
    signed_ip: str = "",
    signed_agent: str = "",
) -> bytes:
    """서명이 없으면 확인용 PDF 를 만든다"""
    _register_fonts()
    story = [_p(document["title"], 16, True, align=1, spaceAfter=5 * mm), _parties(document)]
    if document["intro"]:
        story += [Spacer(1, 4 * mm), _p(document["intro"], 9.5)]
    for article in document["articles"]:
        flow = _article(article)
        if article["no"] == "제9조" and signature:
            confirm = _grid(
                [[_p("교부확인", bold=True, align=1), _image(signature, 28 * mm, 11 * mm)]],
                [20 * mm, 36 * mm],
                ("BACKGROUND", (0, 0), (0, 0), SHADE),
                ("ALIGN", (1, 0), (1, 0), "CENTER"),
                hAlign="RIGHT",
            )
            flow += [Spacer(1, 1 * mm), confirm]
        # 제목만 앞 장에 남지 않게 첫 문장과 묶는다
        story += [KeepTogether(flow[:2]), *flow[2:]]

    signatures = _signatures(document, seal, signature, signed_at)
    if document["articles"]:
        story += [
            signatures,
            PageBreak(),
            _p("[별첨] 근로계약기간 및 근로시간", 13, True, align=1, spaceAfter=5 * mm),
            _schedule(document, seal, signature),
        ]
    else:
        story += [Spacer(1, 4 * mm), _schedule(document, seal, signature), signatures]

    if signed_at:
        story += _sign_record(number, signed_at, signed_ip, signed_agent)
    return _render(number, document, story, signed_at)


def build_resignation_pdf(
    *,
    number: str,
    document: dict,
    signature: Optional[bytes] = None,
    signed_at: Optional[datetime] = None,
    signed_ip: str = "",
    signed_agent: str = "",
) -> bytes:
    """서명이 없으면 사유와 날짜가 빈 확인용 PDF 를 만든다"""
    _register_fonts()
    worker, answers = document["worker"], document["resignation"]

    def date_or_dash(value):
        return format_date(value) if value else "-"

    def head(text):
        return _p(text, 10, True, align=1)

    def cell(text):
        return _p(text or "-", 10)

    # 줄바꿈을 살려서 보여준다
    reason = [_p(line or " ", 10.5) for line in (answers["reason"] or "-").splitlines()]
    label = 28 * mm
    value = WIDTH / 2 - label
    info = _grid(
        [
            [head("소속"), cell(document["company"]["name"]), "", ""],
            [head("성명"), cell(worker["name"]), head("생년월일"), cell(format_date(worker["birth_date"]))],
            [head("직급"), cell(answers["position"]), head("연락처"), cell(worker["phone"])],
            [
                head("입사일"),
                cell(date_or_dash(answers["hire_date"])),
                head("마지막 근무일"),
                cell(date_or_dash(answers["last_work_date"])),
            ],
        ],
        [label, value, label, value],
        ("SPAN", (1, 0), (3, 0)),
        ("BACKGROUND", (0, 0), (0, -1), SHADE),
        ("BACKGROUND", (2, 1), (2, -1), SHADE),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    )
    story = [
        Spacer(1, 8 * mm),
        _p(document["title"], 24, True, align=1, spaceAfter=12 * mm),
        info,
        Spacer(1, 8 * mm),
        _p("사직 사유", 11, True, spaceAfter=2 * mm),
        *reason,
        Spacer(1, 14 * mm),
    ]
    sign_table = Table(
        [[_p(f"성명 : {worker['name']} (서명)", 11, align=2), _image(signature, 40 * mm, 20 * mm)]],
        colWidths=[WIDTH - 48 * mm, 48 * mm],
        rowHeights=[22 * mm],
    )
    sign_table.setStyle(
        TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("ALIGN", (1, 0), (1, 0), "CENTER")])
    )
    story.append(
        KeepTogether(
            [
                _p(
                    f"본인은 위 사유로 {date_or_dash(answers['last_work_date'])}까지 근무하고 "
                    "사직하고자 하여 이 사직서를 제출합니다.",
                    11.5,
                    align=1,
                ),
                Spacer(1, 14 * mm),
                _p(format_date(signed_at.date().isoformat()) if signed_at else "서명 전", 11, align=1),
                Spacer(1, 6 * mm),
                sign_table,
                Spacer(1, 12 * mm),
                _p(f"{document['company']['name']} 귀하", 13, True, align=1),
            ]
        )
    )
    if signed_at:
        story += _sign_record(number, signed_at, signed_ip, signed_agent)
    return _render(number, document, story, signed_at)
