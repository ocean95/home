"""Supabase 접속 주소를 .env에 저장합니다. 사용: python set_db_url.py

주소와 비밀번호는 화면에 다시 출력하지 않고, 접속에 성공할 때만 저장합니다.
"""
import getpass
import re
from pathlib import Path
from urllib.parse import quote

import psycopg

ENV = Path(__file__).with_name(".env")
# Supabase 화면에 따라 자리표시자 이름이 다릅니다.
PLACEHOLDERS = ("[YOUR-DATABASE-PASSWORD]", "[YOUR-PASSWORD]")


def build_url(url: str, password: str) -> str:
    url = url.strip()
    for placeholder in PLACEHOLDERS:
        url = url.replace(placeholder, quote(password, safe=""))
    return url


def save(url: str) -> None:
    text = ENV.read_text(encoding="utf-8") if ENV.exists() else ""
    line = f"DATABASE_URL={url}"
    if re.search(r"^DATABASE_URL=.*$", text, flags=re.M):
        text = re.sub(r"^DATABASE_URL=.*$", lambda _: line, text, flags=re.M)
    else:
        text = text.rstrip("\n") + f"\n{line}\n"
    ENV.write_text(text, encoding="utf-8")


def main() -> None:
    saved = re.search(r"^SUPABASE_POOLER_URL=(.+)$", ENV.read_text(encoding="utf-8") if ENV.exists() else "", flags=re.M)
    if saved:
        url = saved.group(1).strip()
        print("접속 주소는 .env에 준비되어 있어요. 비밀번호만 입력하세요.")
    else:
        url = input("1) Connect > Session pooler 주소를 붙여 넣고 Enter: ").strip()
    if not url.startswith(("postgresql://", "postgres://")) or not any(p in url for p in PLACEHOLDERS):
        raise SystemExit(f"저장 안 함: postgresql:// 로 시작하고 비밀번호 자리표시자가 든 주소를 붙여 넣으세요.")
    password = getpass.getpass("DB 비밀번호를 입력하고 Enter (화면에 안 보여요): ")
    full = build_url(url, password)
    try:
        psycopg.connect(full, connect_timeout=15).close()
    except psycopg.Error as error:
        reason = str(error).replace(password, "***") if password else str(error)
        raise SystemExit(f"저장 안 함: 접속하지 못했어요.\n{reason}")
    save(full)
    print("저장 완료: 접속까지 확인했어요.")


if __name__ == "__main__":
    main()
