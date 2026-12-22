"""한국관광공사 국문 관광정보 서비스(GW) 호출과 값 변환."""
import html
import json
import re
from datetime import datetime, timedelta, timezone
from urllib.parse import unquote, urlencode

import httpx

from ..config import TOUR_API_KEY
from ..runtime import IS_WORKERS

BASE = "https://apis.data.go.kr/B551011/KorService2"
KST = timezone(timedelta(hours=9))

# 화면의 지역 묶음 → 법정동 시도코드 (12는 전남광주통합특별시)
REGION_CODES = {
    "수도권": ["11", "28", "41"],
    "강원": ["51"],
    "충청": ["30", "36110", "43", "44"],
    "전라": ["12", "52"],
    "경상": ["26", "27", "31", "47", "48"],
    "제주": ["50"],
}
CATEGORIES = ["자연", "바다", "역사·문화", "체험", "먹거리"]

INTRO_FIELDS = {
    12: [("이용 시간", "usetime"), ("쉬는 날", "restdate"), ("주차", "parking")],
    39: [("대표 메뉴", "firstmenu"), ("영업 시간", "opentimefood"), ("쉬는 날", "restdatefood"), ("주차", "parkingfood")],
}


class TourApiError(Exception):
    """메시지에 요청 주소(인증키 포함)를 넣지 않습니다."""


def get_json(url: str, query: dict) -> dict:
    if not IS_WORKERS:
        return httpx.get(url, params=query, timeout=30).json()
    # Workers에서는 동기 httpx 요청이 응답하지 않아 런타임의 fetch를 씁니다.
    from pyodide.ffi import run_sync
    from workers import fetch

    response = run_sync(fetch(f"{url}?{urlencode(query)}"))
    return json.loads(run_sync(response.text()))


def call(path: str, **params) -> tuple[list[dict], int]:
    if not TOUR_API_KEY:
        raise TourApiError("TOUR_API_KEY가 설정되지 않았어요")
    query = {"MobileOS": "WEB", "MobileApp": "home", "_type": "json", **params,
             "serviceKey": unquote(TOUR_API_KEY)}
    try:
        data = get_json(f"{BASE}/{path}", query)
    except Exception:  # 오류 내용에 인증키가 든 주소가 있어 그대로 남기지 않습니다.
        raise TourApiError("관광정보 API에 연결하지 못했어요") from None
    header = data.get("response", {}).get("header", {})
    if header.get("resultCode") != "0000":
        reason = (data.get("OpenAPI_ServiceResponse", {}).get("cmmMsgHeader", {}).get("returnAuthMsg")
                  or header.get("resultMsg") or data.get("resultMsg") or "알 수 없는 오류")
        raise TourApiError(f"관광정보 API 오류: {reason}")
    body = data["response"]["body"]
    items = body["items"]["item"] if body.get("items") else []
    return items, int(body.get("totalCount") or 0)


def plain(value) -> str:
    text = re.sub(r"<br\s*/?>", "\n", str(value or ""), flags=re.I)
    return html.unescape(re.sub(r"<[^>]*>", "", text)).replace("\xa0", " ").strip()


def region_of(code) -> str | None:
    return next((name for name, codes in REGION_CODES.items() if str(code) in codes), None)


def category_of(item: dict) -> str:
    if str(item.get("contenttypeid")) == "39":
        return "먹거리"
    if re.search("해수욕장|해변", item.get("title", "")):
        return "바다"
    return {"NA": "자연", "HS": "역사·문화", "VE": "역사·문화", "EX": "체험"}.get(item.get("lclsSystm1"), "관광지")


def parse_time(value) -> datetime | None:
    try:
        return datetime.strptime(str(value), "%Y%m%d%H%M%S").replace(tzinfo=KST).astimezone(timezone.utc)
    except ValueError:
        return None


def to_spot(item: dict) -> dict | None:
    """목록 항목을 spots 테이블 값으로 바꿉니다. 지역을 모르면 None."""
    region = region_of(item.get("lDongRegnCd"))
    content_id, content_type = str(item.get("contentid", "")), str(item.get("contenttypeid", ""))
    if not (region and content_id.isdigit() and content_type.isdigit()):
        return None  # 원본에 번호가 빈 항목이 있습니다.
    address = " ".join(filter(None, [item.get("addr1"), item.get("addr2")]))
    parts = (item.get("addr1") or "").split(" ")
    image = item.get("firstimage") or item.get("firstimage2") or ""
    return {
        "id": int(content_id),
        "content_type_id": int(content_type),
        "name": item.get("title") or "",
        "region": region,
        "place": parts[1] if len(parts) > 1 else "",
        "category": category_of(item),
        "address": address,
        "tel": plain(item.get("tel")),
        "image": image.replace("http://", "https://", 1),
        "image_type": item.get("cpyrhtDivCd") or "",
        "source_modified_at": parse_time(item.get("modifiedtime")),
    }


def detail(content_id: int, content_type_id: int) -> dict:
    items, _ = call("detailCommon2", contentId=content_id)
    if not items:
        raise TourApiError("원본에서 여행지를 찾지 못했어요")
    common = items[0]
    intro_items, _ = call("detailIntro2", contentId=content_id, contentTypeId=content_type_id)
    intro = intro_items[0] if intro_items else {}
    homepage = re.search(r"https?://[^\s\"'<>]+", common.get("homepage") or "")
    return {
        "overview": plain(common.get("overview")),
        "tel": plain(common.get("tel")),
        "homepage": homepage.group(0) if homepage else "",
        "info": [[label, plain(intro.get(name))] for label, name in INTRO_FIELDS.get(content_type_id, [])
                 if plain(intro.get(name))],
    }
