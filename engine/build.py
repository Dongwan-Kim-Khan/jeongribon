# -*- coding: utf-8 -*-
"""build.py — 정리본 원본(_src)을 HTML 파일 하나로 묶는다.

사용:  python engine/build.py <정리본 폴더>                 예) python engine/build.py examples/수요와_공급
       python engine/build.py <정리본 폴더> --out 다른이름.html

원본:  <정리본 폴더>/_src/page.html   (+ 같은 폴더의 조각 *.html, 데이터 *.json, 그림, 선택 extra.css·extra.js)
결과:  <정리본 폴더>/result.html       (page.html 첫 줄 메타의 "out"으로 이름을 바꿀 수 있다)
       CSS·JS·그림·데이터를 전부 안에 넣은 파일 하나라서 인터넷 없이도 열린다(글꼴만 인터넷에서 불러오고, 없으면 기본 글꼴).

page.html 첫 줄 메타 (JSON, 전부 선택):
  <!--hb {"title": "책 제목", "short": "목차 맨 앞 짧은 이름", "desc": "한 줄 설명",
          "foot": "<p>출처: …</p>", "theme": "blue", "notice": true, "out": "result.html"} -->
  theme  : blue(기본) · rose · green · amber · violet, 또는 "#C2410C" 같은 색 하나
  notice : 맨 위 'AI가 만든 정리예요…' 한 줄. false면 끔, 글자를 주면 그 글로 바꿈
  out    : 결과 파일 이름 (정리본 폴더 안)

page.html 안에서 쓰는 것 (자세한 건 skills/jeongribon/references/components.md):
  <!--include 조각.html-->                                                   같은 폴더 조각 끼워 넣기 (조각 안에서 또 써도 됨)
  <script type="application/json" data-hb="quiz" data-file="quiz.json"></script>  JSON을 파일에서 읽어 넣기
  <img src="그림.png">                                                       로컬 그림은 줄여서(WebP) 파일 안에 넣음
"""
import argparse
import base64
import datetime as dt
import html as htmlmod
import io
import json
import mimetypes
import re
import sys
from pathlib import Path

ENGINE = Path(__file__).resolve().parent
REPO = ENGINE.parent
HB = ENGINE / "hanbook"
REPO_URL = "https://github.com/Dongwan-Kim-Khan/jeongribon"

# 색: (밝은 화면 글자색, 버튼색, 옅은 바탕, 어두운 화면 글자색, 버튼색, 옅은 바탕)
THEMES = {
    "blue": ("#1F5BBF", "#2F6FD6", "#E6EEFB", "#8DB4FF", "#5B8FF0", "#1B2A44"),
    "rose": ("#B3305F", "#D6457A", "#FBE7EF", "#FF9BBE", "#E0608E", "#3A1D29"),
    "green": ("#2F7344", "#3F8A55", "#E5F2E8", "#8FD3A2", "#5AA56E", "#1B3122"),
    "amber": ("#94590C", "#B9771E", "#FBEFDC", "#F2BD72", "#D99A3E", "#3A2A14"),
    "violet": ("#6440AD", "#7A52C7", "#EFE8FB", "#BBA1F5", "#9475DB", "#2A2142"),
}
NOTICE_DEFAULT = "AI가 만든 정리예요. 시험 전에 원자료와 꼭 맞춰 보세요."
BUILTIN_KINDS = ("compare", "flow", "glossary", "quiz", "flash", "traps")

STATS = {"img": 0, "raw": 0, "out": 0}
PROBLEMS = []   # 결과는 만들되 고쳐야 하는 것
ERRORS = []     # 결과를 못 만드는 것


def read(p):
    return Path(p).read_text(encoding="utf-8")


def warn(msg):
    PROBLEMS.append(msg)
    print("  ! " + msg)


# ---------- 색 ----------
def _hex(c):
    c = c.lstrip("#")
    if len(c) == 3:
        c = "".join(x * 2 for x in c)
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def _mix(a, b, t):
    """a와 b를 t(0~1)만큼 섞은 색."""
    ra, rb = _hex(a), _hex(b)
    return "#" + "".join(f"{round(x + (y - x) * t):02X}" for x, y in zip(ra, rb))


def palette(theme):
    if not theme:
        return THEMES["blue"]
    if theme in THEMES:
        return THEMES[theme]
    if re.fullmatch(r"#[0-9A-Fa-f]{6}|#[0-9A-Fa-f]{3}", str(theme)):
        base = theme
        return (base, _mix(base, "#FFFFFF", .12), _mix(base, "#FFFFFF", .88),
                _mix(base, "#FFFFFF", .5), _mix(base, "#FFFFFF", .25), _mix(base, "#15171A", .78))
    warn(f'모르는 theme "{theme}" → blue로 만들어요 (쓸 수 있는 것: {", ".join(THEMES)} 또는 "#RRGGBB")')
    return THEMES["blue"]


# ---------- 그림 ----------
def img_data_uri(path, max_w=1100):
    """로컬 그림 → data URI. 크면 줄이고 WebP로 바꾼다(Pillow 없으면 원본 그대로)."""
    raw = Path(path).read_bytes()
    STATS["img"] += 1
    STATS["raw"] += len(raw)
    mime = mimetypes.guess_type(str(path))[0] or "application/octet-stream"
    out = raw
    if mime.startswith("image/") and not mime.endswith("svg+xml") and len(raw) > 30_000:
        try:
            from PIL import Image
            im = Image.open(io.BytesIO(raw))
            if im.width > max_w:
                im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
            if im.mode not in ("RGB", "RGBA"):
                im = im.convert("RGBA" if "transparency" in im.info or im.mode in ("P", "LA") else "RGB")
            buf = io.BytesIO()
            im.save(buf, "WEBP", quality=80, method=4)
            if buf.tell() < len(raw):
                out, mime = buf.getvalue(), "image/webp"
        except Exception as e:  # 그림 하나 실패해도 계속
            warn(f"그림 줄이기 실패(원본 그대로 넣음): {Path(path).name} ({e})")
    STATS["out"] += len(out)
    return f"data:{mime};base64,{base64.b64encode(out).decode('ascii')}"


def find_asset(ref, bases):
    if not ref or ref.startswith(("http://", "https://", "data:", "//", "#")):
        return None
    clean = ref.split("?")[0].split("#")[0]
    for b in bases:
        c = (Path(b) / clean).resolve()
        if c.is_file():
            return c
    return None


def inline_json_images(obj, bases):
    """JSON 안의 img / images / photo 경로를 data URI로."""
    if isinstance(obj, dict):
        out = {}
        for k, v in obj.items():
            if k in ("img", "images", "photo") and isinstance(v, (str, list)):
                vals = [v] if isinstance(v, str) else v
                new = []
                for x in vals:
                    fp = find_asset(x, bases) if isinstance(x, str) else None
                    if isinstance(x, str) and not fp and not x.startswith(("http", "data:")):
                        warn(f"그림 없음: {x}")
                    new.append(img_data_uri(fp) if fp else x)
                out[k] = new[0] if isinstance(v, str) else new
                continue
            out[k] = inline_json_images(v, bases)
        return out
    if isinstance(obj, list):
        return [inline_json_images(x, bases) for x in obj]
    return obj


def dump_json(obj):
    return json.dumps(obj, ensure_ascii=False).replace("</", "<\\/")


TEMPLATE = """<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="generator" content="jeongribon (움직이는 정리본)">
<title>__TITLE__</title>
<meta name="description" content="__DESC__">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
<style>
__CSS__
</style>
<style>:root{--accent:__A1__;--accent-ui:__A2__;--tint:__A3__;--accent-d:__D1__;--accent-ui-d:__D2__;--tint-d:__D3__}</style>
<style>
__REPOCSS__
</style>
<style>
__EXTRACSS__
</style>
</head>
<body data-book="__BOOK__">
__NOTICE__
<nav class="hb-nav" aria-label="목차"><div class="hb-bar"><i></i></div><div class="wrap"><a class="home" href="#top">__SHORT__</a><span class="links-slot" style="display:contents"></span><span class="tools"><button class="hb-btn" id="hb-ts" type="button" aria-pressed="true" title="근거(쪽·녹음 시각) 표시 켜고 끄기">근거</button><button class="hb-btn" id="hb-theme" type="button">어둡게</button></span></div></nav>
<main id="top">
__BODY__
</main>
<footer class="hb-foot"><div class="wrap">__FOOT__</div></footer>
<button class="totop" type="button" aria-label="맨 위로">↑</button>
<script>window.HB = __HBDATA__;</script>
<script>
__EXTRAJS__
</script>
<script>
__JS__
</script>
</body>
</html>
"""


def find_book(arg):
    p = Path(arg).resolve()
    if p.is_file() and p.name == "page.html":
        p = p.parent
    if (p / "_src" / "page.html").is_file():
        return p, p / "_src"
    if (p / "page.html").is_file():          # _src 폴더를 바로 준 경우
        return p.parent, p
    return None, None


def build(book_arg, out_arg=None):
    book, src = find_book(book_arg)
    if not book:
        print(f"원본을 못 찾았어요: {book_arg}/_src/page.html 이 있어야 해요.")
        return None
    body = read(src / "page.html")
    meta = {}
    m = re.match(r"\s*<!--hb\s+(\{[\s\S]*?\})\s*-->", body)
    if m:
        try:
            meta = json.loads(m.group(1))
        except ValueError as e:
            ERRORS.append(f"page.html 첫 줄 메타(JSON)가 잘못됐어요: {e}")
        body = body[m.end():]
    else:
        warn('page.html 첫 줄에 <!--hb {"title": …} --> 메타가 없어요. 제목 없이 만들어요.')

    # 1. 조각 끼우기 (조각 안의 조각도)
    def repl_inc(mm):
        name = mm.group(1)
        fp = src / name
        if not fp.is_file():
            ERRORS.append(f"조각 파일이 없어요: _src/{name}")
            return ""
        return read(fp)
    for _ in range(6):
        new = re.sub(r"<!--include\s+([^\s>]+)\s*-->", repl_inc, body)
        if new == body:
            break
        body = new

    bases = [src, book]

    # 2. data-file JSON 넣기 (+ 그림)
    def repl_json(mm):
        tag_open, fname = mm.group(1), mm.group(2)
        fp = src / fname
        if not fp.is_file():
            ERRORS.append(f"JSON 파일이 없어요: _src/{fname}")
            return tag_open.replace(f'data-file="{fname}"', "") + "{}</script>"
        try:
            obj = json.loads(read(fp))
        except ValueError as e:
            ERRORS.append(f"JSON 문법 오류: _src/{fname} — {e}")
            return tag_open.replace(f'data-file="{fname}"', "") + "{}</script>"
        return tag_open.replace(f' data-file="{fname}"', "").replace(f'data-file="{fname}"', "") + dump_json(inline_json_images(obj, bases)) + "</script>"
    body = re.sub(r'(<script\b[^>]*data-file="([^"]+)"[^>]*>)\s*</script>', repl_json, body)

    # 3. 글 안에 바로 쓴 JSON 블록: 문법 확인 + 그림 넣기
    def repl_inline_json(mm):
        head, txt = mm.group(1), mm.group(2)
        kind = (re.search(r'data-hb="([^"]+)"', head) or [None, "?"])[1]
        try:
            obj = json.loads(txt or "{}")
        except ValueError as e:
            snippet = re.sub(r"\s+", " ", txt.strip())[:70]
            ERRORS.append(f'JSON 문법 오류: data-hb="{kind}" 블록 — {e} — 시작: {snippet}')
            return mm.group(0)
        if '"img"' in txt or '"photo"' in txt or '"images"' in txt:
            return head + dump_json(inline_json_images(obj, bases)) + "</script>"
        return mm.group(0)
    body = re.sub(r'(<script\b[^>]*type="application/json"[^>]*>)([\s\S]*?)</script>', repl_inline_json, body)

    # 4. 그림 넣기
    def repl_img(mm):
        tag = mm.group(0)
        sm = re.search(r'src="([^"]+)"', tag)
        if not sm:
            return tag
        fp = find_asset(sm.group(1), bases)
        if not fp:
            if not sm.group(1).startswith(("http", "data:")):
                warn(f"그림 없음: {sm.group(1)}")
            return tag
        return tag.replace(sm.group(1), img_data_uri(fp))
    body = re.sub(r"<img\b[^>]*>", repl_img, body)

    extra_css = read(src / "extra.css") if (src / "extra.css").is_file() else ""
    extra_js = read(src / "extra.js") if (src / "extra.js").is_file() else ""

    # 5. 점검: 모르는 부품, 이 버전에서 뺀 기능, 컴퓨터 경로
    for kind in sorted(set(re.findall(r'data-hb="([^"]+)"', body))):
        if kind not in BUILTIN_KINDS and not re.search(r"\b" + re.escape(kind) + r"\b", extra_js):
            warn(f'모르는 부품 data-hb="{kind}" — 기본 부품({", ".join(BUILTIN_KINDS)})이 아니고 extra.js에도 없어요.')
    for attr, what in (("data-note", "회차 노트 연결"), ("data-reel", "릴스 연결"), ("data-hb-notes", "노트 목록"), ("data-viz", "연표·지도 부품")):
        if attr + "=" in body or f"<div {attr}>" in body:
            warn(f"{attr}({what})는 이 버전에 없어요. 보통 링크(<a href>)나 compare·flow 부품, extra.js 위젯으로 바꿔 주세요.")
    wgs = re.findall(r'data-wg="([^"]+)"', body)
    for name in sorted(set(wgs)):
        if name not in extra_js:
            warn(f'위젯 data-wg="{name}"을 그리는 코드가 extra.js에 없어요.')
    path_hits = sorted(set(re.findall(r"(?<![A-Za-z])[A-Za-z]:\\{1,2}[^\s\"'<>\\]{1,40}|/(?:Users|home)/[^\s\"'<>/]{1,40}", body + extra_js + extra_css)))
    if path_hits:
        warn("컴퓨터 안 경로가 결과에 들어가요(남에게 보낼 때 드러남): " + ", ".join(path_hits[:5]))

    if ERRORS:
        print("\n만들지 못했어요. 아래를 고친 뒤 다시 실행하세요.")
        for e in ERRORS:
            print("  X " + e)
        return None

    # 6. 합치기
    pal = palette(meta.get("theme"))
    title = meta.get("title") or book.name.replace("_", " ")
    notice = meta.get("notice", True)
    notice_html = ""
    if notice:
        text = notice if isinstance(notice, str) else NOTICE_DEFAULT
        notice_html = f'<div class="jb-notice" role="note"><div class="wrap">{htmlmod.escape(text)}</div></div>'
    built = dt.datetime.now().strftime("%Y-%m-%d %H:%M")
    foot = (meta.get("foot", "") +
            f'<p>만든 때 {built} · <a href="{REPO_URL}">움직이는 정리본</a>으로 만들었어요'
            ' · 문제 채점·카드 외움·읽음 기록은 이 브라우저에만 남아요(어디로도 보내지 않아요).</p>')
    rep = {
        "__TITLE__": htmlmod.escape(title),
        "__DESC__": htmlmod.escape(meta.get("desc", "")),
        "__CSS__": read(HB / "hanbook.css"),
        "__A1__": pal[0], "__A2__": pal[1], "__A3__": pal[2], "__D1__": pal[3], "__D2__": pal[4], "__D3__": pal[5],
        "__REPOCSS__": read(HB / "jeongribon.css"),
        "__EXTRACSS__": extra_css,
        "__BOOK__": htmlmod.escape(meta.get("id") or title),
        "__NOTICE__": notice_html,
        "__SHORT__": htmlmod.escape(meta.get("short") or title),
        "__FOOT__": foot,
        "__HBDATA__": dump_json({"book": title, "built": built, "reels": None}),
        "__EXTRAJS__": extra_js.replace("</script>", "<\\/script>"),
        "__JS__": read(HB / "hanbook.js"),
    }
    page = TEMPLATE
    for k, v in rep.items():
        page = page.replace(k, v)
    page = page.replace("__BODY__", body)   # 본문은 마지막에 (본문 글자가 다른 자리표와 겹치지 않게)

    out_p = Path(out_arg).resolve() if out_arg else book / (meta.get("out") or "result.html")
    out_p.parent.mkdir(parents=True, exist_ok=True)
    out_p.write_text(page, encoding="utf-8", newline="\n")

    n = {k: len(re.findall(f'data-hb="{k}"', body)) for k in BUILTIN_KINDS}
    secs = len(re.findall(r'<section\b[^>]*class="hb-sec"', body))
    quiz_items = len(re.findall(r'"type"\s*:\s*"(?:mc|ox|type|short|essay)"', body))
    chips = len(re.findall(r'class="ts"', body)) + len(re.findall(r'"src"\s*:\s*"[^"]+"', body))
    try:
        shown = out_p.relative_to(Path.cwd())
    except ValueError:
        shown = out_p
    print(f"저장: {shown}  ({out_p.stat().st_size / 1024:.0f} KB)")
    print(f"  부 {secs}개 · 문제 {quiz_items}개 · 부품 " + ", ".join(f"{k} {v}" for k, v in n.items() if v)
          + f" · 위젯 {len(wgs)}개 · 근거 칩 {chips}개 · 그림 {STATS['img']}개"
          + (f" ({STATS['raw'] / 1024:.0f}→{STATS['out'] / 1024:.0f} KB)" if STATS["img"] else ""))
    if not chips:
        warn("근거 칩(<span class=\"ts\">, JSON의 \"src\")이 하나도 없어요. 사실마다 자료 위치를 달아 주세요.")
    if PROBLEMS:
        print(f"고칠 것 {len(PROBLEMS)}개 (위 ! 줄)")
    return out_p


def main():
    for s in (sys.stdout, sys.stderr):
        try:
            s.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    ap = argparse.ArgumentParser(description="정리본 원본(_src)을 HTML 파일 하나로 묶는다.")
    ap.add_argument("book", help="정리본 폴더 (안에 _src/page.html)")
    ap.add_argument("--out", help="결과 파일 경로 (기본: 정리본 폴더/result.html 또는 메타의 out)")
    a = ap.parse_args()
    return 0 if build(a.book, a.out) else 1


if __name__ == "__main__":
    sys.exit(main())
