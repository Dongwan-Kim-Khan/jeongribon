# -*- coding: utf-8 -*-
"""extract.py — 수업 자료에서 글자를 뽑아 쪽·슬라이드·줄 번호가 붙은 txt로 만든다 (근거 칩을 달기 쉽게).

사용:  python engine/extract.py <자료 폴더 또는 파일> [--out <폴더>]
       예) python engine/extract.py my_books/경제원론/자료
결과:  <자료 폴더>/_text/<원래 이름>.txt  +  _text/목록.txt (파일마다 무엇을 했고 다음에 뭘 하면 되는지)

  PDF            → "=== 3쪽 ===" 표시와 함께 글자. 글자가 거의 없으면 스캔본 → AI가 쪽 그림을 직접 읽는다
  PPTX           → "=== 슬라이드 3 ===" + 표 + 발표자 메모
  DOCX           → 문단마다 줄 번호
  TXT·MD·SRT·VTT → 줄 번호를 붙여 복사 (녹음 받아쓰기 txt도 여기)
  그림(jpg·png)   → 목록에만 적음 (AI가 그림을 직접 본다)
  녹음·영상       → 목록에만 적음 → engine/transcribe.py 로 받아쓰기
  HWP·PPT·DOC(옛 형식) → 목록에 'PDF로 저장해서 다시 넣어 주세요'
"""
import argparse
import re
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import short, utf8_console  # noqa: E402

TEXT_EXT = {".txt", ".md", ".srt", ".vtt", ".csv"}
IMG_EXT = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".gif", ".bmp"}
AV_EXT = {".m4a", ".mp3", ".wav", ".aac", ".ogg", ".flac", ".wma", ".mp4", ".m4v", ".mov", ".webm", ".mkv", ".avi"}
OLD_EXT = {".hwp", ".hwpx", ".ppt", ".doc", ".key", ".pages"}


def numbered(lines):
    w = len(str(len(lines)))
    return "\n".join(f"{i:>{w}}| {ln}" for i, ln in enumerate(lines, 1))


def do_pdf(fp):
    from pypdf import PdfReader
    r = PdfReader(str(fp))
    parts, chars, empty = [], 0, 0
    for i, page in enumerate(r.pages, 1):
        try:
            t = page.extract_text() or ""
        except Exception:
            t = ""
        t = re.sub(r"[ \t]+\n", "\n", t).strip()
        chars += len(t)
        if len(t) < 20:
            empty += 1
        parts.append(f"=== {i}쪽 ===\n{t}")
    n = len(r.pages)
    note = f"{n}쪽, 글자 {chars:,}자"
    todo = "읽기"
    if n and empty / n > 0.5:
        note += f" — {empty}쪽은 글자가 거의 없어요(스캔본·그림 슬라이드일 수 있음)"
        todo = "글자가 없는 쪽은 PDF를 그림으로 직접 읽기"
    return "\n\n".join(parts), note, todo


def _shape_texts(shape):
    out = []
    if getattr(shape, "has_text_frame", False) and shape.has_text_frame:
        t = "\n".join(p.text for p in shape.text_frame.paragraphs if p.text.strip())
        if t.strip():
            out.append(t)
    if getattr(shape, "has_table", False) and shape.has_table:
        for row in shape.table.rows:
            out.append(" | ".join(c.text.strip() for c in row.cells))
    if hasattr(shape, "shapes"):          # 묶음 도형
        for s in shape.shapes:
            out += _shape_texts(s)
    return out


def do_pptx(fp):
    from pptx import Presentation
    prs = Presentation(str(fp))
    parts, chars = [], 0
    for i, slide in enumerate(prs.slides, 1):
        texts = []
        for sh in slide.shapes:
            texts += _shape_texts(sh)
        body = "\n".join(texts).strip()
        if slide.has_notes_slide:
            nt = slide.notes_slide.notes_text_frame.text.strip() if slide.notes_slide.notes_text_frame else ""
            if nt:
                body += f"\n[발표자 메모] {nt}"
        chars += len(body)
        parts.append(f"=== 슬라이드 {i} ===\n{body}")
    return "\n\n".join(parts), f"슬라이드 {len(prs.slides)}장, 글자 {chars:,}자", "읽기 (그림만 있는 슬라이드는 PDF로도 받아 그림으로 보기)"


def do_docx(fp):
    with zipfile.ZipFile(fp) as z:
        xml = z.read("word/document.xml").decode("utf-8", "replace")
    paras = []
    for p in re.findall(r"<w:p[ >][\s\S]*?</w:p>", xml):
        t = "".join(re.findall(r"<w:t[^>]*>([^<]*)</w:t>", p))
        t = t.replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&").replace("&quot;", '"').replace("&apos;", "'")
        if t.strip():
            paras.append(t)
    return numbered(paras), f"문단 {len(paras)}개", "읽기"


def do_text(fp):
    raw = fp.read_bytes()
    for enc in ("utf-8-sig", "cp949", "utf-16"):
        try:
            txt = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        txt = raw.decode("utf-8", "replace")
    lines = txt.splitlines()
    return numbered(lines), f"{len(lines)}줄", "읽기"


def main():
    utf8_console()
    ap = argparse.ArgumentParser(description="수업 자료에서 글자 뽑기")
    ap.add_argument("src", help="자료 폴더 또는 파일")
    ap.add_argument("--out", help="txt를 둘 폴더 (기본: 자료 폴더/_text)")
    a = ap.parse_args()
    src = Path(a.src).resolve()
    if not src.exists():
        sys.exit(f"없어요: {a.src}")
    files = sorted(p for p in (src.rglob("*") if src.is_dir() else [src])
                   if p.is_file() and "_text" not in p.parts and not p.name.startswith((".", "~$")))
    out = Path(a.out).resolve() if a.out else (src if src.is_dir() else src.parent) / "_text"
    out.mkdir(parents=True, exist_ok=True)
    rows = []
    for fp in files:
        ext = fp.suffix.lower()
        rel = fp.relative_to(src) if src.is_dir() else Path(fp.name)
        try:
            if ext == ".pdf":
                text, note, todo = do_pdf(fp)
            elif ext == ".pptx":
                text, note, todo = do_pptx(fp)
            elif ext == ".docx":
                text, note, todo = do_docx(fp)
            elif ext in TEXT_EXT:
                text, note, todo = do_text(fp)
            elif ext in IMG_EXT:
                rows.append(f"[그림] {rel} → AI가 그림을 직접 보기")
                continue
            elif ext in AV_EXT:
                rows.append(f"[녹음] {rel} → 받아쓰기: python engine/transcribe.py \"{short(fp)}\" (설치 안 했으면 받아쓰기 txt를 달라고 하기)")
                continue
            elif ext in OLD_EXT:
                rows.append(f"[못 읽음] {rel} → 이 형식은 못 읽어요. 원래 프로그램에서 'PDF로 저장'해서 다시 넣어 주세요")
                continue
            else:
                rows.append(f"[건너뜀] {rel} (모르는 형식)")
                continue
        except Exception as e:
            rows.append(f"[실패] {rel} → {type(e).__name__}: {str(e)[:120]}")
            continue
        dst = out / (str(rel).replace("\\", "__").replace("/", "__") + ".txt")
        dst.write_text(f"# 원본: {rel}\n# {note}\n\n{text}\n", encoding="utf-8")
        rows.append(f"[글자] {rel} → {dst.name} ({note}) → {todo}")
    (out / "목록.txt").write_text("\n".join(rows) + "\n", encoding="utf-8")
    print("\n".join(rows) if rows else "읽을 파일이 없어요.")
    print(f"\n뽑은 글: {short(out)}  (목록: {short(out / '목록.txt')})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
