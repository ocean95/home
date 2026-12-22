"""관광지(12)와 음식점(39) 전체 목록을 DB에 저장합니다. 사용: python -m app.services.sync

한 번에 1,000건씩 받아 전체가 30회 안팎이라 개발계정 한도 안에서 매일 돌릴 수 있습니다.
"""
from datetime import timedelta

from sqlalchemy import delete, select

from ..db import SessionLocal
from ..init_db import init_db
from ..models import RateEvent, Spot, SyncState, now
from . import tour_api

PAGE = 1000


def fetch_all() -> list[dict]:
    spots: dict[int, dict] = {}
    for content_type in (12, 39):
        page = 1
        while True:
            items, total = tour_api.call("areaBasedList2", contentTypeId=content_type, numOfRows=PAGE,
                                         pageNo=page, arrange="C")
            for item in items:
                if spot := tour_api.to_spot(item):
                    spots[spot["id"]] = spot
            print(f"  타입 {content_type}: {min(page * PAGE, total):,}/{total:,}", flush=True)
            if not items or page * PAGE >= total:
                break
            page += 1
    return list(spots.values())


def sync() -> int:
    init_db()
    with SessionLocal() as db:
        state = db.get(SyncState, "spots") or SyncState(name="spots")
        db.add(state)
        state.last_run_at = now()
        try:
            rows = fetch_all()
        except tour_api.TourApiError as error:
            state.last_error = str(error)
            db.commit()
            raise
        existing = {spot.id: spot for spot in db.scalars(select(Spot))}
        for row in rows:
            if spot := existing.pop(row["id"], None):
                if not row["tel"]:
                    row.pop("tel")  # 상세에서 받은 전화번호를 지우지 않습니다.
                for key, value in row.items():
                    setattr(spot, key, value)
                spot.visible = True
            else:
                db.add(Spot(**row))
        for gone in existing.values():
            gone.visible = False
        db.execute(delete(RateEvent).where(RateEvent.created_at < now() - timedelta(days=1)))
        state.synced_through = now().date()
        state.last_error = None
        db.commit()
    return len(rows)


if __name__ == "__main__":
    print(f"관광지 {sync():,}곳 저장 완료")
