from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Spot, now
from ..services import tour_api

router = APIRouter(prefix="/api")
PAGE_SIZE = 12


def card(spot: Spot) -> dict:
    return {"id": spot.id, "name": spot.name, "region": spot.region, "place": spot.place,
            "cat": spot.category, "desc": spot.address, "image": spot.image, "imageType": spot.image_type}


@router.get("/spots")
def list_spots(region: str = "전체", category: str = "전체", page: int = Query(1, ge=1, le=10000),
               db: Session = Depends(get_db)):
    if (region != "전체" and region not in tour_api.REGION_CODES) or (
            category != "전체" and category not in tour_api.CATEGORIES):
        raise HTTPException(400, "알 수 없는 지역 또는 카테고리예요")
    if db.scalar(select(Spot.id).limit(1)) is None:
        raise HTTPException(503, "아직 관광지 데이터를 저장하지 않았어요")
    where = [Spot.visible]
    if region != "전체":
        where.append(Spot.region == region)
    # 전체는 음식점을 빼고 보여 줍니다. 음식점은 먹거리에서 봅니다.
    where.append(Spot.content_type_id == 12 if category == "전체" else Spot.category == category)
    total = db.scalar(select(func.count()).select_from(Spot).where(*where))
    # 사진이 있는 곳을 먼저, 그 안에서 최근 수정순
    order = (Spot.image == "", Spot.source_modified_at.desc().nulls_last(), Spot.id)
    rows = db.scalars(select(Spot).where(*where).order_by(*order)
                      .limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE))
    return {"items": [card(s) for s in rows], "total": total, "hasMore": page * PAGE_SIZE < total}


@router.get("/spot")
def get_spot(id: int = Query(gt=0), db: Session = Depends(get_db)):
    spot = db.get(Spot, id)
    if not spot or not spot.visible:
        raise HTTPException(404, "여행지를 찾을 수 없어요")
    stale = not spot.detail_fetched_at or (
        spot.source_modified_at and spot.detail_fetched_at < spot.source_modified_at)
    if stale:
        try:
            found = tour_api.detail(spot.id, spot.content_type_id)
        except tour_api.TourApiError as error:
            print("상세 수집 실패:", error)  # 실패해도 목록 정보는 보여 줍니다.
        else:
            found["tel"] = found["tel"] or spot.tel
            for key, value in found.items():
                setattr(spot, key, value)
            spot.detail_fetched_at = now()
            db.commit()
    return {**card(spot), "desc": spot.overview, "address": spot.address, "tel": spot.tel,
            "homepage": spot.homepage, "info": spot.info}
