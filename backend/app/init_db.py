"""테이블을 만듭니다. 사용: python -m app.init_db"""
from sqlalchemy import inspect

from .config import BACKEND_DIR
from .db import get_engine
from .models import Base


def init_db() -> str:
    engine = get_engine()
    if engine.dialect.name == "sqlite":
        Base.metadata.create_all(engine)
        return "SQLite 테이블 준비 완료"
    existing = set(inspect(engine).get_table_names()) & set(Base.metadata.tables)
    if existing == set(Base.metadata.tables):
        return "테이블이 이미 있습니다"
    if existing:
        raise SystemExit(f"일부 테이블만 있습니다: {sorted(existing)}. 직접 확인한 뒤 다시 실행하세요.")
    sql = (BACKEND_DIR / "sql" / "schema.sql").read_text(encoding="utf-8")
    with engine.begin() as connection:
        connection.exec_driver_sql(sql)
    return "Supabase 테이블 생성 완료"


if __name__ == "__main__":
    print(init_db())
