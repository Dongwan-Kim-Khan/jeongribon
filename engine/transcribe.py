# -*- coding: utf-8 -*-
"""transcribe.py — 수업 녹음을 내 컴퓨터에서 받아쓴다 (faster-whisper, 무료, 인터넷에 올리지 않음).

사용:  python engine/transcribe.py <녹음 파일> [<녹음 파일> ...] [--model small] [--lang ko] [--out <폴더>]
       예) python engine/transcribe.py my_books/경제원론/자료/3주차.m4a
결과:  녹음 옆에 <이름>.txt — 줄마다 [시:분:초] 말한 내용. 정리본 근거 칩에 이 시각을 쓴다(예: 3주차 01:12:40).

- 처음 쓰기 전에 설치: INSTALL.md '받아쓰기 (선택)' 단계 (패키지 + 모델 약 480MB).
- 모델: small(기본, 빠름) · medium(더 정확, 약 1.5GB) · large-v3-turbo(가장 정확, 약 1.6GB, 느림).
  환경변수 WHISPER_SIZE 로 기본값을 바꿀 수 있다.
- 걸리는 시간은 컴퓨터마다 크게 다르다. 1시간 녹음이면 small도 수십 분 걸릴 수 있다. 진행 상황을 몇 분 단위로 보여 준다.
- m4a·mp3·wav·mp4 등 대부분 열린다(따로 FFmpeg가 필요 없음).
"""
import argparse
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import WHISPER_SIZE, short, utf8_console, whisper_dir  # noqa: E402


def hms(t):
    t = int(t)
    return f"{t // 3600:02d}:{t % 3600 // 60:02d}:{t % 60:02d}"


def load(size):
    from faster_whisper import WhisperModel
    d = whisper_dir(size)
    src = str(d) if (d / "model.bin").exists() else size     # 레포 models/에 없으면 Hugging Face 캐시(없으면 받음)
    if src == size:
        print(f"whisper-{size} 모델이 레포 models/에 없어서 인터넷 캐시에서 불러와요(처음이면 받는 중).", flush=True)
    return WhisperModel(src, device="cpu", compute_type="int8", cpu_threads=os.cpu_count() or 4)


def main():
    utf8_console()
    ap = argparse.ArgumentParser(description="녹음 받아쓰기 (내 컴퓨터에서)")
    ap.add_argument("audio", nargs="+")
    ap.add_argument("--model", default=WHISPER_SIZE)
    ap.add_argument("--lang", default="ko")
    ap.add_argument("--out", help="txt를 둘 폴더 (기본: 녹음 옆)")
    a = ap.parse_args()
    try:
        model = load(a.model)
    except ImportError:
        sys.exit("받아쓰기 프로그램이 아직 없어요. INSTALL.md의 '받아쓰기 (선택)' 단계를 먼저 하거나, 받아쓰기 txt를 직접 넣어 주세요.")
    for path in a.audio:
        fp = Path(path).resolve()
        if not fp.is_file():
            print(f"없어요: {path}")
            continue
        out_dir = Path(a.out).resolve() if a.out else fp.parent
        out_dir.mkdir(parents=True, exist_ok=True)
        dst = out_dir / (fp.stem + ".txt")
        t0 = time.time()
        segs, info = model.transcribe(str(fp), language=a.lang, vad_filter=True, beam_size=5,
                                      condition_on_previous_text=False)
        total = info.duration or 0
        print(f"받아쓰는 중: {fp.name} (길이 {hms(total)}, 모델 {a.model})", flush=True)
        lines, last = [], 0
        for s in segs:
            text = s.text.strip()
            if text:
                lines.append(f"[{hms(s.start)}] {text}")
            if s.end - last >= 300:            # 5분 분량마다 진행 표시
                last = s.end
                el = time.time() - t0
                left = el / max(s.end, 1) * max(total - s.end, 0)
                print(f"  {hms(s.end)} / {hms(total)}  (남은 시간 약 {int(left // 60) + 1}분)", flush=True)
        head = f"# 받아쓰기: {fp.name} · 모델 whisper-{a.model} · 길이 {hms(total)}\n# 기계가 받아쓴 글이라 틀린 낱말이 있을 수 있어요. 이름·숫자는 슬라이드와 맞춰 보세요.\n\n"
        dst.write_text(head + "\n".join(lines) + "\n", encoding="utf-8")
        print(f"저장: {short(dst)}  ({len(lines)}줄, {int((time.time() - t0) // 60)}분 {int((time.time() - t0) % 60)}초 걸림)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
