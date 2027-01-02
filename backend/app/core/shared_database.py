"""두 지점이 함께 쓰는 공용 DB.

지점마다 DB(직원, 급여 등)는 따로이고, 지점끼리 주고받는 내용만 여기에 저장한다.
SharedBase 를 쓰는 모델은 지점 DB 에 만들어지지 않는다.
"""
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import settings

_url = make_url(settings.DATABASE_URL)

shared_engine = create_engine(
    _url.set(database=settings.SHARED_DB_NAME), pool_pre_ping=True
)
SharedSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=shared_engine)
SharedBase = declarative_base()


def get_shared_db():
    db = SharedSessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_shared_db() -> None:
    """공용 DB 와 테이블이 없으면 만든다. 두 지점 서버가 동시에 시작해도 한 번만 만든다"""
    server = create_engine(_url.set(database=None))
    try:
        with server.connect() as conn:
            conn.execute(text("SELECT GET_LOCK('megabox_shared_init', 20)"))
            try:
                conn.execute(
                    text(
                        f"CREATE DATABASE IF NOT EXISTS `{settings.SHARED_DB_NAME}` "
                        "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
                    )
                )
                SharedBase.metadata.create_all(bind=shared_engine)
            finally:
                conn.execute(text("SELECT RELEASE_LOCK('megabox_shared_init')"))
    finally:
        server.dispose()
