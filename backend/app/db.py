from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from .config import database_url

url = database_url()
is_sqlite = url.startswith("sqlite")
# prepare_threshold=None: Supabase의 트랜잭션 풀러에서도 동작하게 합니다.
engine = create_engine(
    url,
    pool_pre_ping=True,
    connect_args={"check_same_thread": False} if is_sqlite else {"prepare_threshold": None},
)

if is_sqlite:

    @event.listens_for(engine, "connect")
    def _foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")


SessionLocal = sessionmaker(engine, expire_on_commit=False)


def get_db():
    session: Session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
