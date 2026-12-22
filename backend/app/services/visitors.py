"""익명 식별, 자동 닉네임, 도배 제한."""
import hashlib
import random
from datetime import timedelta

from fastapi import Depends, Header, HTTPException, Request
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..config import IP_HASH_SALT
from ..db import get_db
from ..models import RateEvent, Visitor, now
from ..runtime import IS_WORKERS

ADJECTIVES = ["조용한", "부지런한", "느긋한", "씩씩한", "다정한", "호기심 많은", "산뜻한", "든든한"]
LIMITS = {"visitor": (5, 3600), "post": (1, 60), "comment": (1, 10)}  # (횟수, 초)


def sha256(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def new_nickname() -> str:
    return f"{random.choice(ADJECTIVES)} 여행자 {random.randint(1, 99)}"


def check_rate(db: Session, request: Request, action: str, visitor_id=None) -> None:
    """한도를 넘으면 429. 통과하면 기록을 추가합니다(커밋은 호출한 쪽에서)."""
    limit, seconds = LIMITS[action]
    ip = request.client.host if request.client else ""
    if IS_WORKERS:  # Cloudflare가 붙여 주는 실제 접속자 주소입니다.
        ip = request.headers.get("cf-connecting-ip", ip)
    ip_hash = sha256(IP_HASH_SALT + ip)
    who = RateEvent.ip_hash == ip_hash
    if visitor_id:
        who = or_(who, RateEvent.visitor_id == visitor_id)
    count = db.scalar(select(func.count()).select_from(RateEvent).where(
        RateEvent.action == action, who, RateEvent.created_at > now() - timedelta(seconds=seconds)))
    if count >= limit:
        raise HTTPException(429, "너무 자주 쓰고 있어요. 잠시 뒤에 다시 해 주세요.")
    db.add(RateEvent(action=action, ip_hash=ip_hash, visitor_id=visitor_id))


def optional_visitor(authorization: str = Header(""), db: Session = Depends(get_db)) -> Visitor | None:
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        return None
    return db.scalar(select(Visitor).where(Visitor.token_hash == sha256(token)))


def require_visitor(visitor: Visitor | None = Depends(optional_visitor)) -> Visitor:
    if not visitor:
        raise HTTPException(401, "작성자 정보를 확인할 수 없어요")
    return visitor
