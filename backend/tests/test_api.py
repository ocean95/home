import os
import tempfile

# 실제 DB와 .env 값 대신 임시 SQLite를 씁니다.
os.environ["DATABASE_URL"] = "sqlite:///" + tempfile.mkdtemp().replace("\\", "/") + "/test.db"
os.environ["ADMIN_KEY"] = "test-admin"

from fastapi.testclient import TestClient  # noqa: E402

from app.db import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.models import RateEvent, Spot, now  # noqa: E402


def clear_limits():
    with SessionLocal() as db:
        db.query(RateEvent).delete()
        db.commit()


def test_spots_and_board():
    with TestClient(app) as client:
        assert client.get("/api/spots").status_code == 503
        with SessionLocal() as db:
            db.add(Spot(id=1000, content_type_id=12, name="시험 관광지", region="강원", category="자연",
                        detail_fetched_at=now()))
            db.commit()
        assert client.get("/api/spots?region=강원&category=자연").json()["total"] == 1
        assert client.get("/api/spots?region=없음").status_code == 400
        assert client.get("/api/spot?id=1000").json()["name"] == "시험 관광지"

        def visitor():
            return {"Authorization": "Bearer " + client.post("/api/visitors").json()["token"]}

        me, other = visitor(), visitor()
        post = {"title": "제목이에요", "body": "본문", "spot_id": 1000}
        assert client.post("/api/posts", json=post).status_code == 401
        created = client.post("/api/posts", json=post, headers=me)
        assert created.status_code == 201
        url = f"/api/posts/{created.json()['id']}"
        assert client.post("/api/posts", json=post, headers=me).status_code == 429
        assert client.post("/api/posts", json={"title": " ", "body": "x"}, headers=me).status_code == 422
        assert client.patch(url, json=post, headers=other).status_code == 403
        assert client.delete(url, headers=other).status_code == 403
        assert client.patch(url, json={**post, "title": "고친 제목"}, headers=me).json()["title"] == "고친 제목"

        clear_limits()
        comment = client.post(url + "/comments", json={"body": "댓글"}, headers=other).json()
        assert client.delete(f"/api/comments/{comment['id']}", headers=me).status_code == 403
        assert client.get(url, headers=me).json()["commentCount"] == 1
        assert client.delete(f"/api/admin/comments/{comment['id']}").status_code == 403
        assert client.delete(f"/api/admin/comments/{comment['id']}",
                             headers={"X-Admin-Key": "test-admin"}).status_code == 204
        assert client.delete(url, headers=me).status_code == 204
        assert client.get(url).status_code == 404
