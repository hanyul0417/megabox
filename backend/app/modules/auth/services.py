"""Auth 서비스 — 토큰 발급/갱신/폐기, 패스워드, Rate Limit"""
from __future__ import annotations

import hashlib
import secrets
import time
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
from cryptography.fernet import Fernet
from passlib.context import CryptContext
from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import KST, settings
from app.core.redis import RedisKeys
from app.modules.auth.models import PositionEnum, RefreshToken, StatusEnum, User

# ── 상수 ────────────────────────────────────────────────────────────────
ACCESS_TOKEN_EXPIRE_MINUTES = settings.ACCESS_TOKEN_EXPIRE_MINUTES
# 마지막으로 접속한 뒤 로그인이 유지되는 기간 (접속할 때마다 다시 센다)
REMEMBER_DAYS               = 30
SESSION_DAYS                = 1  # 자동 로그인을 끈 경우
MAX_LOGIN_ATTEMPTS          = settings.MAX_LOGIN_ATTEMPTS
LOGIN_LOCKOUT_MINUTES       = settings.LOGIN_LOCKOUT_MINUTES
MAX_CONCURRENT_SESSIONS     = 10
# 여러 탭이 동시에 갱신하면 방금 바뀐 토큰이 다시 올 수 있다
ROTATION_GRACE_SECONDS      = 60

# ── 패스워드 ─────────────────────────────────────────────────────────────
pwd_context = CryptContext(
    schemes=["bcrypt_sha256", "bcrypt"],
    default="bcrypt_sha256",
    deprecated=["bcrypt"],
)


DUMMY_HASH = pwd_context.hash("__dummy_timing_prevention__")


def hash_password(raw: str) -> str:
    return pwd_context.hash(raw)


def verify_password(raw: str, hashed: str) -> bool:
    return pwd_context.verify(raw, hashed)


# ── 사용자 조회 ───────────────────────────────────────────────────────────
def get_user_by_username(db: Session, username: str) -> Optional[User]:
    return db.execute(
        select(User).where(User.username == username)
    ).scalar_one_or_none()


def is_admin_position(pos: PositionEnum) -> bool:
    return pos in {PositionEnum.admin, PositionEnum.system}


# ── SSN 암호화 ────────────────────────────────────────────────────────────
fernet = Fernet(settings.SSN_SECRET_KEY)


def encrypt_ssn(ssn: str) -> str:
    return fernet.encrypt(ssn.encode()).decode()


def decrypt_ssn(token: str) -> str:
    return fernet.decrypt(token.encode()).decode()


# ── Access Token (JWT) ────────────────────────────────────────────────────
def create_access_token(*, user: User) -> tuple[str, str, int]:
    """JWT Access Token 발급.

    Returns:
        (token_str, jti, expires_in_seconds)
    """
    now = datetime.now(timezone.utc)
    jti = str(uuid.uuid4())
    exp = now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)

    payload = {
        "sub":       str(user.id),
        "jti":       jti,
        "username":  user.username,
        "position":  user.position.value,
        "is_admin":  user.position in {PositionEnum.admin, PositionEnum.system},
        "is_system": user.position == PositionEnum.system,
        "iat":       int(now.timestamp()),
        "exp":       int(exp.timestamp()),
    }
    token = jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return token, jti, ACCESS_TOKEN_EXPIRE_MINUTES * 60


# ── Refresh Token (Opaque) ────────────────────────────────────────────────
def _make_refresh_token() -> tuple[str, str]:
    """(raw_token, sha512_hash) 쌍을 생성한다.

    raw_token: 클라이언트에게 전달 (httpOnly Cookie)
    sha512_hash: Redis/DB 저장 키
    """
    raw    = secrets.token_hex(64)  # 128-char hex
    hashed = hashlib.sha512(raw.encode()).hexdigest()
    return raw, hashed


@dataclass(frozen=True)
class RefreshSession:
    """살아 있는 Refresh Token"""

    token_hash: str
    user_id: int
    family: str
    remember: bool


def _parse_session(token_hash: str, value: str) -> RefreshSession:
    user_id, _, rest = value.partition(":")
    family, _, remember = rest.partition(":")
    # family 가 없는 것은 예전에 발급한 토큰. 모두 자동 로그인이었다
    return RefreshSession(token_hash, int(user_id), family or uuid.uuid4().hex, remember != "0")


async def _drop_token(*, session: RefreshSession, redis: Redis) -> None:
    await redis.delete(RedisKeys.refresh_token(session.token_hash))
    await redis.srem(RedisKeys.session(session.user_id), session.token_hash)


async def _trim_sessions(*, user_id: int, redis: Redis) -> None:
    """만료된 세션을 정리하고, 너무 많으면 가장 오래 쓰지 않은 것부터 지운다"""
    key = RedisKeys.session(user_id)
    alive: list[tuple[int, str]] = []
    for token_hash in await redis.smembers(key):
        ttl = await redis.ttl(RedisKeys.refresh_token(token_hash))
        if ttl < 0:
            await redis.srem(key, token_hash)
        else:
            alive.append((ttl, token_hash))
    for _, token_hash in sorted(alive)[: max(len(alive) - MAX_CONCURRENT_SESSIONS, 0)]:
        await redis.delete(RedisKeys.refresh_token(token_hash))
        await redis.srem(key, token_hash)


async def issue_refresh_token(
    *,
    user: User,
    db: Session,
    redis: Redis,
    jti: str,
    ip_address: str | None,
    device_info: str | None,
    remember: bool,
    previous: RefreshSession | None = None,
) -> str:
    """Refresh Token을 Redis(primary) + DB(audit)에 저장하고 raw token을 반환한다."""
    raw_token, token_hash = _make_refresh_token()
    now_dt = datetime.now(KST)
    life   = timedelta(days=REMEMBER_DAYS if remember else SESSION_DAYS)
    ttl    = int(life.total_seconds())
    family = previous.family if previous else uuid.uuid4().hex
    parent = previous.token_hash if previous else ""

    # Redis 저장
    value = f"{user.id}:{family}:{int(remember)}"
    await redis.setex(RedisKeys.refresh_token(token_hash), ttl, value)
    await redis.sadd(RedisKeys.session(user.id), token_hash)
    await redis.setex(RedisKeys.family(family), ttl, f"{token_hash}:{parent}")
    if not previous:
        await _trim_sessions(user_id=user.id, redis=redis)

    # DB 기록
    db.add(RefreshToken(
        user_id=user.id,
        token_hash=token_hash,
        jti=jti,
        device_info=device_info,
        ip_address=ip_address,
        issued_at=now_dt,
        expires_at=now_dt + life,
    ))

    return raw_token


def _mark_revoked(db: Session, token_hash: str, reason: str) -> None:
    db.query(RefreshToken).filter_by(token_hash=token_hash, is_revoked=False).update({
        "is_revoked":    True,
        "revoked_at":    datetime.now(KST),
        "revoke_reason": reason,
    })


async def rotate_refresh_token(
    *,
    session: RefreshSession,
    user: User,
    db: Session,
    redis: Redis,
    new_jti: str,
    ip_address: str | None,
    device_info: str | None,
) -> str:
    """기존 Refresh Token을 폐기하고 새 토큰을 발급한다 (Token Rotation)."""
    raw_token = await issue_refresh_token(
        user=user, db=db, redis=redis,
        jti=new_jti, ip_address=ip_address, device_info=device_info,
        remember=session.remember, previous=session,
    )
    # 새 토큰을 저장한 뒤에 지운다. 도중에 끊겨도 로그인이 풀리지 않는다
    await redis.setex(
        RedisKeys.rotated(session.token_hash),
        REMEMBER_DAYS * 86400,
        f"{session.family}:{int(time.time())}",
    )
    await _drop_token(session=session, redis=redis)
    _mark_revoked(db, session.token_hash, "rotated")
    return raw_token


async def find_refresh_session(
    token_hash: str, redis: Redis
) -> tuple[RefreshSession | None, bool]:
    """(이어서 쓸 세션, 도용 의심 여부).

    이미 바뀐 토큰이 다시 와도 아래 두 경우는 정상 사용자이므로 이어서 쓴다.
    - 새 토큰을 보냈지만 기기가 받지 못했다 (새 토큰이 아직 쓰인 적이 없다)
    - 여러 탭이 거의 동시에 갱신했다
    """
    value = await redis.get(RedisKeys.refresh_token(token_hash))
    if value:
        return _parse_session(token_hash, value), False

    rotated = await redis.get(RedisKeys.rotated(token_hash))
    if not rotated:
        return None, False
    family, _, rotated_at = rotated.partition(":")
    current_hash, _, parent_hash = (await redis.get(RedisKeys.family(family)) or "").partition(":")
    value = current_hash and await redis.get(RedisKeys.refresh_token(current_hash))
    if not value:
        return None, False  # 로그아웃했거나 기간이 지났다

    is_recent = time.time() - int(rotated_at) <= ROTATION_GRACE_SECONDS
    is_normal = parent_hash == token_hash or is_recent
    return _parse_session(current_hash, value), not is_normal


async def revoke_refresh_session(
    *, session: RefreshSession, db: Session, redis: Redis, reason: str
) -> None:
    """그 기기의 로그인만 끊는다. 다른 기기는 그대로 둔다"""
    await _drop_token(session=session, redis=redis)
    await redis.delete(RedisKeys.family(session.family))
    _mark_revoked(db, session.token_hash, reason)


async def revoke_access_token(*, jti: str, redis: Redis, remaining_ttl: int) -> None:
    """로그아웃된 Access Token의 JTI를 블랙리스트에 등록한다."""
    if remaining_ttl > 0:
        await redis.setex(RedisKeys.blacklist(jti), remaining_ttl, "1")


# ── Rate Limiting ─────────────────────────────────────────────────────────
async def check_login_rate_limit(*, username: str, ip: str, redis: Redis) -> None:
    """로그인 시도 횟수 확인. 초과 시 TooManyRequestsError를 발생시킨다."""
    ip_key   = RedisKeys.login_rate_ip(ip)
    user_key = RedisKeys.login_rate_user(username)

    ip_count   = await redis.incr(ip_key)
    user_count = await redis.incr(user_key)

    lockout_ttl = LOGIN_LOCKOUT_MINUTES * 60
    if ip_count == 1:
        await redis.expire(ip_key, lockout_ttl)
    if user_count == 1:
        await redis.expire(user_key, lockout_ttl)

    if ip_count > MAX_LOGIN_ATTEMPTS or user_count > MAX_LOGIN_ATTEMPTS:
        from fastapi import HTTPException, status
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"로그인 시도가 너무 많습니다. {LOGIN_LOCKOUT_MINUTES}분 후 다시 시도해주세요.",
        )


async def reset_login_rate_limit(*, username: str, ip: str, redis: Redis) -> None:
    """로그인 성공 시 카운터를 초기화한다."""
    await redis.delete(
        RedisKeys.login_rate_ip(ip),
        RedisKeys.login_rate_user(username),
    )
