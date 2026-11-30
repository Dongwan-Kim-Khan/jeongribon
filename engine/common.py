# -*- coding: utf-8 -*-
"""엔진 스크립트들이 같이 쓰는 것: 레포 위치, 모델 위치, 글자 깨짐 방지."""
import os
import sys
from pathlib import Path

ENGINE = Path(__file__).resolve().parent
REPO = ENGINE.parent
MODELS = REPO / "models"
WHISPER_SIZE = os.environ.get("WHISPER_SIZE", "small")


def whisper_dir(size=None):
    return Path(os.environ.get("WHISPER_MODEL_DIR", str(MODELS / f"whisper-{size or WHISPER_SIZE}")))


def utf8_console():
    """윈도우 콘솔(cp949)에서 한글·기호 출력이 깨지거나 멈추지 않게 한다."""
    for s in (sys.stdout, sys.stderr):
        try:
            s.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass


def short(p):
    """화면에 보여 줄 경로: 지금 폴더 기준으로 짧게."""
    p = Path(p).resolve()
    try:
        return str(p.relative_to(Path.cwd()))
    except ValueError:
        return str(p)
