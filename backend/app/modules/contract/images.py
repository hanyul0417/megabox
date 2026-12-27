"""서명·도장 이미지 확인"""

import base64
import binascii
import io

from fastapi import HTTPException
from PIL import Image

MAX_SIDE = 1600


def read_png(data_url: str) -> bytes:
    """화면에서 보낸 투명 PNG 를 확인하고 여백을 잘라 다시 저장한다"""
    try:
        raw = base64.b64decode(data_url.split(",", 1)[1], validate=True)
        image = Image.open(io.BytesIO(raw), formats=["PNG"])
        if max(image.size) > MAX_SIDE:
            raise HTTPException(400, "이미지가 너무 큽니다.")
        image = image.convert("RGBA")
    except (binascii.Error, OSError, ValueError, SyntaxError) as e:
        raise HTTPException(400, "이미지를 읽을 수 없습니다.") from e

    box = image.getchannel("A").point(lambda alpha: 255 if alpha > 40 else 0).getbbox()
    if not box or max(box[2] - box[0], box[3] - box[1]) < 20:
        raise HTTPException(400, "서명이나 도장이 비어 있습니다.")

    buffer = io.BytesIO()
    image.crop(box).save(buffer, "PNG", optimize=True)
    return buffer.getvalue()


def to_data_url(png: bytes) -> str:
    return "data:image/png;base64," + base64.b64encode(png).decode()
