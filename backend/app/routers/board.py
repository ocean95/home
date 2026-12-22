import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Comment, Post, Spot, Visitor, now
from ..schemas import CommentIn, PostIn
from ..services.visitors import check_rate, new_nickname, optional_visitor, require_visitor, sha256

router = APIRouter(prefix="/api")
PAGE_SIZE = 20


def iso(value: datetime | None) -> str | None:
    if value is None:
        return None
    # SQLite는 시간대 없이 돌려주므로 UTC로 표시합니다.
    return (value if value.tzinfo else value.replace(tzinfo=timezone.utc)).isoformat()


def post_json(db: Session, post: Post, viewer: Visitor | None) -> dict:
    spot = db.get(Spot, post.spot_id) if post.spot_id else None
    count = db.scalar(select(func.count()).select_from(Comment)
                      .where(Comment.post_id == post.id, Comment.deleted_at.is_(None)))
    return {"id": post.id, "title": post.title, "body": post.body,
            "nickname": db.get(Visitor, post.visitor_id).nickname,
            "spot": {"id": spot.id, "name": spot.name, "visible": spot.visible} if spot else None,
            "mine": bool(viewer and viewer.id == post.visitor_id), "commentCount": count,
            "createdAt": iso(post.created_at), "updatedAt": iso(post.updated_at)}


def comment_json(db: Session, comment: Comment, viewer: Visitor | None) -> dict:
    return {"id": comment.id, "body": comment.body, "nickname": db.get(Visitor, comment.visitor_id).nickname,
            "mine": bool(viewer and viewer.id == comment.visitor_id), "createdAt": iso(comment.created_at)}


def find_post(db: Session, post_id: int) -> Post:
    post = db.get(Post, post_id)
    if not post or post.deleted_at:
        raise HTTPException(404, "글을 찾을 수 없어요")
    return post


def find_comment(db: Session, comment_id: int) -> Comment:
    comment = db.get(Comment, comment_id)
    if not comment or comment.deleted_at:
        raise HTTPException(404, "댓글을 찾을 수 없어요")
    find_post(db, comment.post_id)
    return comment


def require_owner(item, visitor: Visitor) -> None:
    if item.visitor_id != visitor.id:
        raise HTTPException(403, "내가 쓴 것만 고치거나 지울 수 있어요")


def check_spot(db: Session, spot_id: int | None) -> None:
    if spot_id and not db.get(Spot, spot_id):
        raise HTTPException(400, "태그할 관광지를 찾을 수 없어요")


@router.post("/visitors", status_code=201)
def create_visitor(request: Request, db: Session = Depends(get_db)):
    check_rate(db, request, "visitor")
    token = secrets.token_urlsafe(32)
    visitor = Visitor(token_hash=sha256(token), nickname=new_nickname())
    db.add(visitor)
    db.commit()
    return {"token": token, "nickname": visitor.nickname}


@router.get("/posts")
def list_posts(page: int = Query(1, ge=1, le=10000), spot_id: int | None = None,
               db: Session = Depends(get_db), viewer: Visitor | None = Depends(optional_visitor)):
    where = [Post.deleted_at.is_(None)]
    if spot_id:
        where.append(Post.spot_id == spot_id)
    total = db.scalar(select(func.count()).select_from(Post).where(*where))
    rows = db.scalars(select(Post).where(*where).order_by(Post.created_at.desc(), Post.id.desc())
                      .limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE))
    return {"items": [post_json(db, p, viewer) for p in rows], "total": total, "hasMore": page * PAGE_SIZE < total}


@router.get("/posts/{post_id}")
def get_post(post_id: int, db: Session = Depends(get_db), viewer: Visitor | None = Depends(optional_visitor)):
    post = find_post(db, post_id)
    comments = db.scalars(select(Comment).where(Comment.post_id == post.id, Comment.deleted_at.is_(None))
                          .order_by(Comment.created_at, Comment.id))
    return {**post_json(db, post, viewer), "comments": [comment_json(db, c, viewer) for c in comments]}


@router.post("/posts", status_code=201)
def create_post(data: PostIn, request: Request, db: Session = Depends(get_db),
                visitor: Visitor = Depends(require_visitor)):
    check_spot(db, data.spot_id)
    check_rate(db, request, "post", visitor.id)
    post = Post(visitor_id=visitor.id, title=data.title, body=data.body, spot_id=data.spot_id)
    db.add(post)
    db.commit()
    return post_json(db, post, visitor)


@router.patch("/posts/{post_id}")
def update_post(post_id: int, data: PostIn, db: Session = Depends(get_db),
                visitor: Visitor = Depends(require_visitor)):
    post = find_post(db, post_id)
    require_owner(post, visitor)
    check_spot(db, data.spot_id)
    post.title, post.body, post.spot_id, post.updated_at = data.title, data.body, data.spot_id, now()
    db.commit()
    return post_json(db, post, visitor)


@router.delete("/posts/{post_id}", status_code=204)
def delete_post(post_id: int, db: Session = Depends(get_db), visitor: Visitor = Depends(require_visitor)):
    post = find_post(db, post_id)
    require_owner(post, visitor)
    post.deleted_at = now()
    db.commit()


@router.post("/posts/{post_id}/comments", status_code=201)
def create_comment(post_id: int, data: CommentIn, request: Request, db: Session = Depends(get_db),
                   visitor: Visitor = Depends(require_visitor)):
    find_post(db, post_id)
    check_rate(db, request, "comment", visitor.id)
    comment = Comment(post_id=post_id, visitor_id=visitor.id, body=data.body)
    db.add(comment)
    db.commit()
    return comment_json(db, comment, visitor)


@router.patch("/comments/{comment_id}")
def update_comment(comment_id: int, data: CommentIn, db: Session = Depends(get_db),
                   visitor: Visitor = Depends(require_visitor)):
    comment = find_comment(db, comment_id)
    require_owner(comment, visitor)
    comment.body, comment.updated_at = data.body, now()
    db.commit()
    return comment_json(db, comment, visitor)


@router.delete("/comments/{comment_id}", status_code=204)
def delete_comment(comment_id: int, db: Session = Depends(get_db), visitor: Visitor = Depends(require_visitor)):
    comment = find_comment(db, comment_id)
    require_owner(comment, visitor)
    comment.deleted_at = now()
    db.commit()
