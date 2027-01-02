"""계약서 문구. 이미 보낸 계약서에는 보낸 시점의 문구가 저장되어 있어 여기를 고쳐도 바뀌지 않는다"""

from datetime import date

from app.core.config import settings

# 지점별 사업주 정보. 여기에 없는 지점은 계약서 기능을 쓸 수 없다
COMPANIES = {
    "안산중앙": {
        "name": "(주)유진텍코퍼레이션 안산지점(메가박스 안산중앙점)",
        "ceo": "이준호",
        "address": "경기도 안산시 단원구 고잔2길 41 9층",
        "phone": "031-401-7700",
    },
    "진천": {
        "name": "(주)유진텍코퍼레이션 진천지점(메가박스 진천점)",
        "ceo": "이준호",
        "address": "충북 진천군 진천읍 중앙북로 9, 3층",
        "phone": "043-536-3421",
    },
}
COMPANY = COMPANIES.get(settings.STORE_NAME)
DAY_NAMES = "월화수목금토일"


def _item(text: str, *notes: str, no: str = "") -> dict:
    return {"no": no, "text": text, "notes": list(notes)}


def _period_item(has_end: bool) -> dict:
    if has_end:
        return _item(
            "기간의 정함이 있는 근로계약을 체결하며, 근로계약기간은 변동 가능성을 감안하여 "
            "당사자 합의를 거쳐 「별첨」 기재 내용에 따른다.",
            "계약을 갱신하는 경우에도 「별첨」에 내용을 작성하여 따른다.",
        )
    return _item(
        "기간의 정함이 없는 근로계약을 체결하며, 근로계약 시작일은 「별첨」 기재 내용에 따른다.",
        "근로일이나 근로시간을 변경하는 경우에도 「별첨」에 내용을 작성하여 따른다.",
    )


def _articles(wage: int, has_end: bool) -> list[dict]:
    won = f"{wage:,}원"
    return [
        {
            "no": "제1조",
            "title": "근로계약기간",
            "items": [_period_item(has_end)],
        },
        {
            "no": "제2조",
            "title": "근로자의 성실의무",
            "items": [
                _item('"근로자"는 "사업주"의 명령, 지시에 따라 성실히 업무에 종사한다.')
            ],
        },
        {
            "no": "제3조",
            "title": "담당업무 및 근로시간",
            "items": [
                _item(
                    "담당업무 : 제조, 판매, 고객응대 서비스, 청결, 안전 등 극장 운영을 위한 제반 업무",
                    no="1.",
                ),
                _item(
                    "근로시간 및 휴게시간 : 「별첨」에 따른다.",
                    "구체적인 근로시간 및 휴게시간은 근무지점에서 정한 근무스케줄에 따르며, "
                    "1일 4시간 이상 근무 시 30분, 1일 8시간 이상 근무 시 1시간의 휴게시간을 제공한다.",
                    no="2.",
                ),
                _item(
                    '"사업주"는 업무상 필요성이 있는 경우 "근로자"의 근로일, 근로시간을 조정할 수 있다.',
                    "계약기간 중 근로일, 근로시간을 변경할 경우 당사자 간의 협의하에 진행한다.",
                    no="3.",
                ),
            ],
        },
        {
            "no": "제4조",
            "title": "임금의 구성항목",
            "items": [
                _item(
                    '"근로자"의 임금은 약정된 시급에 대하여 월 근로시간 수를 비례하여 지급한다. '
                    f"시급 {won} (주휴수당 별도, 주휴수당 계산법 [근무시간 / 40] * 8 * {won})",
                    '추후 시급 변경이 있는 경우 별도 표기가 없을 시 "근로자"는 당해 연도 최저임금을 적용한다.',
                    no="1.",
                ),
                _item(
                    "근로기준법에 의거 1주일 소정 근로일수 만근 시 주휴수당을 지급하며, "
                    "월평균 1주 소정근로시간이 15시간 미만인 경우 주휴수당을 지급하지 않는다.",
                    no="2.",
                ),
                _item(
                    "월 급여는 당월 1일부터 당월 말일까지 계산하여 익월 10일에 근로자가 지정한 계좌로 "
                    "매월 정기적으로 지급한다. (휴일의 경우 전일에 지급한다.)",
                    no="3.",
                ),
                _item(
                    "상기 급여에 대하여 근로소득세, 고용보험, 건강보험, 국민연금 등은 관계법령에 의거하여 "
                    "원천징수 후 지급한다.",
                    no="4.",
                ),
            ],
        },
        {
            "no": "제5조",
            "title": "휴일 및 휴가",
            "items": [
                _item(
                    "유급휴일 : 주휴일(전주간 만근하였을 경우), 근로자의 날, 관공서의 공휴일과 "
                    "대체공휴일(공휴일이 일요일인 경우 제외)",
                    "단, 주휴일은 사업의 특성상 일요일이 아닌 다른 날에 부여할 수 있다.",
                    no="1.",
                ),
                _item(
                    "연차유급휴가 : 근로기준법에 따라 연차유급휴가를 부여하여 수당으로 지급한다. "
                    "(근로기준법에 따라 1주 소정근로시간이 15시간 미만인 경우 연차를 부여하지 않는다.)",
                    no="2.",
                ),
            ],
        },
        {
            "no": "제6조",
            "title": "휴일대체",
            "items": [
                _item(
                    '근로자가 공휴일 근무를 하는 경우 "사업주"는 "근로자"에게 다른 근로일을 특정하여 '
                    "휴일을 부여할 수 있으며, 관련사항은 사업주의 규정에 따른다."
                )
            ],
        },
        {
            "no": "제7조",
            "title": "근로계약조건의 변경",
            "items": [
                _item(
                    '본 근로계약 체결 후 "사업주"와 "근로자"의 합의 없이는 본 계약내용을 변경할 수 없다.'
                )
            ],
        },
        {
            "no": "제8조",
            "title": "중도해지",
            "items": [
                _item(
                    '"사업주"는 "근로자"가 다음 각 호의 내용에 해당하는 경우 계약을 중도에 해지할 수 있다.'
                ),
                _item(
                    "근로기준법 제24조(경영상 이유에 의한 해고)에 적합한 인력감축을 하는 경우", no="1."
                ),
                _item(
                    "형사사건으로 기소되어 형 선고를 받았거나 범법행위를 하여 형사상 소추를 받은 경우",
                    no="2.",
                ),
                _item("신체상의 사유로 정상적인 근무가 불가능할 경우", no="3."),
                _item("업무를 태만히 하거나 직무수행능력이 현저히 부족한 경우", no="4."),
                _item(
                    '"근로자"의 사유로 인해 "사업주"에게 재산상의 손해를 끼친 경우', no="5."
                ),
                _item('"사업주"가 해고를 행한 경우', no="6."),
                _item("1개월을 통산하여 3일 이상 무단결근, 5일 이상 지각 및 조퇴한 경우", no="7."),
                _item("기타 상기 사유에 준하는 경우", no="8."),
            ],
        },
        {
            "no": "제9조",
            "title": "근로계약서 교부",
            "items": [
                _item(
                    '"사업주"는 근로계약을 체결함과 동시에 본 계약서를 사본하여 "근로자"의 교부요구와 '
                    '관계없이 "근로자"에게 교부함(근로기준법 제17조 이행)'
                )
            ],
        },
        {
            "no": "제10조",
            "title": "기타 제반사항",
            "items": [
                _item(
                    "4주간 평균하여 1주 소정근로시간이 15시간 미만인 단기 근로자의 근로조건(근로기준법 "
                    "제18조), 퇴직급여제도(근로기준법 제34조), 유급휴일규정(근로기준법 제55조), "
                    "연차휴가규정(근로기준법 제60~62조)에 의거하여 주휴수당, 연차휴가, 퇴직금을 "
                    "적용받지 아니한다.",
                    no="1.",
                ),
                _item("이 근로계약에 정하지 아니한 사항은 노동관계법령에 따른다.", no="2."),
            ],
        },
    ]


def build_document(
    *,
    kind: str,
    name: str,
    birth_date: date,
    phone: str,
    start_date: date,
    end_date: date | None,
    effective_date: date,
    weekly_off: int | None,
    days: list[dict],
    wage: int | None,
) -> dict:
    """화면과 PDF 가 함께 쓰는 계약서 내용"""
    full = kind == "full"
    return {
        "title": "근로계약서(시급제)" if full else "[별첨] 근로계약기간 및 근로시간",
        "intro": (
            ""
            if full
            else "기존 근로계약서의 「별첨」을 아래 내용으로 갱신하며, 여기에 적지 않은 사항은 "
            "기존 근로계약서에 따른다."
            + ("" if end_date else " 이 계약은 기간의 정함이 없는 근로계약으로 한다.")
        ),
        "company": COMPANY,
        "worker": {
            "name": name,
            "birth_date": birth_date.isoformat(),
            "phone": phone,
            "address": "",
        },
        "wage": wage,
        "articles": _articles(wage, end_date is not None) if full and wage else [],
        "schedule": {
            "start_date": start_date.isoformat(),
            "end_date": end_date.isoformat() if end_date else None,
            "effective_date": effective_date.isoformat(),
            "weekly_off": weekly_off,
            "days": days,
            "weekly_minutes": sum(day["minutes"] for day in days),
        },
    }


def build_resignation(
    *, name: str, birth_date: date, phone: str, position: str, hire_date: date | None
) -> dict:
    """사직서. 마지막 근무일과 사유는 받는 사람이 직접 입력한다"""
    return {
        "title": "사직서",
        "company": COMPANY,
        "worker": {
            "name": name,
            "birth_date": birth_date.isoformat(),
            "phone": phone,
            "address": "",
        },
        "resignation": {
            "position": position,
            "hire_date": hire_date.isoformat() if hire_date else None,
            "last_work_date": None,
            "reason": "",
        },
    }
