from functools import lru_cache

from sqlalchemy import create_engine, event
from sqlalchemy.engine import URL
from sqlalchemy.orm import Session
from sqlalchemy.pool import NullPool

from .config import database_url
from .runtime import IS_WORKERS


def make_engine():
    if IS_WORKERS:
        # Workers는 Hyperdrive가 연결을 모아 주므로 요청마다 새로 연결합니다(psycopg 대신 pg8000).
        from .runtime import worker_env

        hd = worker_env.HYPERDRIVE
        url = URL.create("postgresql+pg8000", username=str(hd.user), password=str(hd.password),
                         host=str(hd.host), port=int(hd.port), database=str(hd.database))
        return create_engine(url, poolclass=NullPool, connect_args={"ssl_context": False})
    url = database_url()
    # prepare_threshold=None: Supabase의 트랜잭션 풀러에서도 동작하게 합니다.
    args = {"check_same_thread": False} if url.startswith("sqlite") else {"prepare_threshold": None}
    return create_engine(url, pool_pre_ping=True, connect_args=args)


@lru_cache
def get_engine():
    """처음 쓸 때 만듭니다. Workers는 요청을 처리하는 중에만 Hyperdrive를 읽을 수 있습니다."""
    engine = make_engine()
    if engine.dialect.name == "sqlite":

        @event.listens_for(engine, "connect")
        def _foreign_keys(connection, _):
            connection.execute("PRAGMA foreign_keys=ON")

    return engine


def SessionLocal() -> Session:
    return Session(get_engine(), expire_on_commit=False)


def get_db():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
