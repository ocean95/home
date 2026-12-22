"""내 컴퓨터(uvicorn)와 Cloudflare Workers의 차이를 모아 둡니다."""
import os
import sys

IS_WORKERS = sys.platform == "emscripten"

if IS_WORKERS:
    from workers import env as worker_env


def setting(name: str, default: str = "") -> str:
    if IS_WORKERS:
        value = getattr(worker_env, name, None)
        if value is not None:
            return str(value).strip()
    return os.getenv(name, default).strip()
