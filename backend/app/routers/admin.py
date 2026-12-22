import hmac

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session

from ..config import ADMIN_KEY
from ..db import get_db
from ..models import now
from .board import find_comment, find_post


def require_admin(x_admin_key: str = Header("")) -> None:
    if not ADMIN_KEY or not hmac.compare_digest(x_admin_key.encode(), ADMIN_KEY.encode()):
        raise HTTPException(403, "관리자 키가 맞지 않아요")


router = APIRouter(prefix="/api/admin", dependencies=[Depends(require_admin)])


@router.delete("/posts/{post_id}", status_code=204)
def hide_post(post_id: int, db: Session = Depends(get_db)):
    find_post(db, post_id).deleted_at = now()
    db.commit()


@router.delete("/comments/{comment_id}", status_code=204)
def hide_comment(comment_id: int, db: Session = Depends(get_db)):
    find_comment(db, comment_id).deleted_at = now()
    db.commit()
