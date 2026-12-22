from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from .config import CORS_ORIGINS
from .db import get_engine
from .init_db import init_db
from .routers import admin, board, spots
from .runtime import IS_WORKERS


@asynccontextmanager
async def lifespan(_: FastAPI):
    if not IS_WORKERS:  # 배포된 서버에서는 테이블을 만들지 않습니다.
        print(init_db(), f"({get_engine().dialect.name})")
    yield


app = FastAPI(title="주말 국내 관광지 API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"])
app.include_router(spots.router)
app.include_router(board.router)
app.include_router(admin.router)


@app.exception_handler(HTTPException)
async def http_error(_: Request, error: HTTPException):
    return JSONResponse({"message": error.detail}, status_code=error.status_code)


@app.exception_handler(RequestValidationError)
async def input_error(_: Request, __: RequestValidationError):
    return JSONResponse({"message": "입력한 값을 확인해 주세요 (제목 2~60자, 본문 1~2,000자, 댓글 1~500자)"}, status_code=422)


@app.get("/api/health")
def health():
    return {"ok": True, "database": get_engine().dialect.name}
