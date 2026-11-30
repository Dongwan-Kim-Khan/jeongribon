# -*- coding: utf-8 -*-
"""설치 도우미. INSTALL.md가 이 스크립트를 단계별로 부른다.

사용:  python engine/install.py check                    무엇이 준비됐고 무엇이 빠졌는지 한 줄씩 보여 준다
       python engine/install.py skill --app claude       스킬을 .claude/skills/jeongribon/ 에 복사(클로드 코드)
       python engine/install.py skill --app antigravity  스킬을 .agents/skills/jeongribon/ 에 복사(안티그래비티)
       python engine/install.py skill --app both         두 곳 다
       python engine/install.py whisper [--model small]  (선택) 녹음 받아쓰기 모델을 models/에 받는다 (small 약 480MB)
"""
import argparse
import importlib
import os
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import REPO, WHISPER_SIZE, utf8_console, whisper_dir  # noqa: E402

SKILL_SRC = REPO / "skills" / "jeongribon"
SKILL_DST = {"claude": REPO / ".claude" / "skills" / "jeongribon", "antigravity": REPO / ".agents" / "skills" / "jeongribon"}
PKGS = [("playwright", "playwright"), ("PIL", "Pillow"), ("pypdf", "pypdf"), ("pptx", "python-pptx")]


def _py():
    """안내 문구에 쓸 지금 파이썬 경로(레포 안 .venv면 짧게)."""
    try:
        return str(Path(sys.executable).resolve().relative_to(REPO))
    except ValueError:
        return f'"{sys.executable}"'


def browser_ok():
    try:
        from playwright.sync_api import sync_playwright
    except Exception:
        return None
    want = os.environ.get("CHECK_BROWSER")
    with sync_playwright() as p:
        for ch in ([want] if want else ["chromium", "msedge", "chrome"]):
            try:
                b = p.chromium.launch(**({} if ch == "chromium" else {"channel": ch}))
                b.close()
                return ch
            except Exception:
                continue
    return None


def cmd_check(_):
    rows, essential_ok = [], True

    def row(ok, name, detail, fix="", essential=True):
        nonlocal essential_ok
        tag = "OK " if ok else ("없음" if essential else "선택")
        rows.append(f"{tag}  {name}: {detail}" + ("" if ok or not fix else f"\n        → {fix}"))
        if not ok and essential:
            essential_ok = False

    v = sys.version_info
    row(v >= (3, 10), "파이썬", f"{v.major}.{v.minor}.{v.micro}", "파이썬 3.10 이상(3.12 권장)을 설치하세요")
    for mod, pip_name in PKGS:
        try:
            m = importlib.import_module(mod)
            row(True, f"패키지 {pip_name}", getattr(m, "__version__", "있음"))
        except Exception as e:
            row(False, f"패키지 {pip_name}", f"못 불러옴 ({str(e)[:60]})", f"{_py()} -m pip install -r requirements.txt")
    ch = browser_ok()
    row(bool(ch), "화면 점검용 브라우저", ch or "크로미움·엣지·크롬 모두 못 엶", f"{_py()} -m playwright install chromium")
    for f in ("hanbook.css", "hanbook.js", "jeongribon.css"):
        row((REPO / "engine" / "hanbook" / f).is_file(), f"정리본 틀 {f}", "engine/hanbook/", "레포를 다시 받으세요")
    try:
        importlib.import_module("faster_whisper")
        have_fw = True
    except Exception:
        have_fw = False
    wd = whisper_dir()
    if have_fw and (wd / "model.bin").exists():
        row(True, "녹음 받아쓰기(선택)", f"whisper-{WHISPER_SIZE} 준비됨", essential=False)
    elif have_fw:
        row(False, "녹음 받아쓰기(선택)", "프로그램은 있고 모델이 없음", f"{_py()} engine/install.py whisper", essential=False)
    else:
        row(False, "녹음 받아쓰기(선택)", "설치 안 함 — 녹음은 받아쓰기 txt를 직접 넣으면 돼요",
            f"{_py()} -m pip install -r requirements-whisper.txt  그다음  {_py()} engine/install.py whisper", essential=False)
    skills = [k for k, d in SKILL_DST.items() if (d / "SKILL.md").exists()]
    rows.append(("OK " if skills else "안내") + f"  스킬 복사: {', '.join(skills) if skills else '아직 안 함'}"
                + ("" if skills else f"\n        → {_py()} engine/install.py skill --app claude (또는 antigravity)"))
    print("\n".join(rows))
    print("\n준비 끝" if essential_ok else "\n빠진 것이 있어요. → 표시된 명령을 실행한 뒤 다시 check 하세요.")
    return 0 if essential_ok else 1


def cmd_skill(a):
    for k in (["claude", "antigravity"] if a.app == "both" else [a.app]):
        dst = SKILL_DST[k]
        if dst.exists():
            shutil.rmtree(dst)
        shutil.copytree(SKILL_SRC, dst)
        print(f"스킬 복사: {dst.relative_to(REPO)}")
    return 0


def cmd_whisper(a):
    try:
        from faster_whisper import download_model
    except ImportError:
        print(f"먼저 받아쓰기 프로그램을 설치하세요: {_py()} -m pip install -r requirements-whisper.txt")
        return 1
    d = whisper_dir(a.model)
    if (d / "model.bin").exists():
        print(f"받아쓰기 모델 이미 있음: models/{d.name}")
        return 0
    print(f"받아쓰기 모델(whisper-{a.model})을 받는 중 → models/{d.name}  (small 약 480MB, 몇 분)", flush=True)
    d.parent.mkdir(parents=True, exist_ok=True)
    download_model(a.model, output_dir=str(d))
    ok = (d / "model.bin").exists()
    print("받아쓰기 모델 받음" if ok else "받기 실패: 인터넷 연결을 확인하고 다시 실행하세요")
    return 0 if ok else 1


def main():
    utf8_console()
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("check")
    s = sub.add_parser("skill")
    s.add_argument("--app", choices=["claude", "antigravity", "both"], required=True)
    w = sub.add_parser("whisper")
    w.add_argument("--model", default=WHISPER_SIZE)
    a = ap.parse_args()
    sys.exit({"check": cmd_check, "skill": cmd_skill, "whisper": cmd_whisper}[a.cmd](a))


if __name__ == "__main__":
    main()
