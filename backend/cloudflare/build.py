"""../app 을 src/app 으로 복사합니다. wrangler가 배포 전에 실행합니다."""
import shutil
from pathlib import Path

here = Path(__file__).resolve().parent
target = here / "src" / "app"
shutil.rmtree(target, ignore_errors=True)
shutil.copytree(here.parent / "app", target, ignore=shutil.ignore_patterns("__pycache__"))
