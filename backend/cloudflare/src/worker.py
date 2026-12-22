"""Cloudflare Workers 시작점. 내 컴퓨터에서는 쓰지 않습니다."""
from sqlalchemy import select
from sqlalchemy.dialects import postgresql
from sqlalchemy.dialects.postgresql import pg8000  # noqa: F401  배포 때 미리 읽어 둡니다.
from sqlalchemy.orm import configure_mappers
from workers import asgi

from app.main import app
from app.models import Comment, Post, Spot, Visitor

# 무료 요금제는 처리 시간(CPU) 제한이 빠듯해, 가능한 준비를 배포 시점(메모리 스냅샷)에 끝냅니다.
configure_mappers()
for model in (Spot, Post, Comment, Visitor):
    select(model).compile(dialect=postgresql.dialect())

Default = asgi.entrypoint(app)
