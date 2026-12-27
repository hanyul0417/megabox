"""배급사 입력값 정리"""

import re

# '은행' 을 붙이면 정식 이름이 되는 은행
_BANKS = (
    "국민 기업 신한 우리 하나 농협 수협 씨티 외환 제주 산업 KDB산업 부산 경남 대구 광주 전북"
).split()
BANK_NAMES = {bank: f"{bank}은행" for bank in _BANKS} | {"SC": "SC제일은행", "SC제일": "SC제일은행"}


def clean_lines(text: str) -> str:
    """줄마다 앞뒤 공백을 없애고, 빈 줄과 '-' 만 적힌 줄은 뺀다"""
    lines = (line.strip() for line in text.splitlines())
    return "\n".join(line for line in lines if line not in ("", "-"))


def split_bank_account(bank: str, account_number: str) -> tuple[str, str]:
    """은행 이름을 정식 이름으로 맞춘다. 한 칸에 같이 적었으면 둘로 나눈다.

    ('하나 / 477-910021-76604', '') → ('하나은행', '477-910021-76604')
    """
    bank, account_number = (
        " ".join(clean_lines(text).split()) for text in (bank, account_number)
    )
    if not bank or not account_number:
        match = re.fullmatch(r"([^\d/]+?)\s*/?\s*(\d[\d -]*)", bank or account_number)
        if match:
            bank, account_number = match.groups()
    return BANK_NAMES.get(bank.upper(), bank), account_number
