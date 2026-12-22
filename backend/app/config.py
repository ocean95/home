import os
from pathlib import Path

from dotenv import load_dotenv

from .runtime import setting

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")

TOUR_API_KEY = setting("TOUR_API_KEY")
ADMIN_KEY = setting("ADMIN_KEY")
IP_HASH_SALT = setting("IP_HASH_SALT") or "local-only-salt"
CORS_ORIGINS = setting("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")


def database_url() -> str:
    url = os.getenv("DATABASE_URL", "").strip()
    if not url:
        return f"sqlite:///{(BACKEND_DIR / 'local.db').as_posix()}"
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url
