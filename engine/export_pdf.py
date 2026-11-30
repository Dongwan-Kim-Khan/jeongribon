# -*- coding: utf-8 -*-
"""export_pdf.py — 정리본 HTML → PDF본 (A4 세로, 폰으로 보기·인쇄용)

사용:  python engine/export_pdf.py <정리본 html> [더 많은 html …] [-o 저장.pdf] [--scale 0.8]
       예) python engine/export_pdf.py my_books/경제학/경제학_정리본.html   → 같은 폴더에 경제학_정리본.pdf

하는 일
  1. 브라우저(Playwright: 내장 Chromium → 없으면 Chrome → Edge)로 file:// 로 연다
  2. 정리본 JS가 끝날 때까지(window.__hbDone) · 글꼴·그림을 다 받을 때까지 기다린다
  3. 인쇄 모드를 켠다: window.HBprint.enter()  (hanbook.js '인쇄 모드' 블록 — 접기 전부 펼침, 문제는 답 없이 전부,
     정답은 맨 뒤 '정답 모음', 암기 카드는 앞/뒤 표, 용어 사전 전체, 움직이는 부품 밑에 안내, 릴스 링크 숨김)
  4. page.pdf(A4, 배경 인쇄, 아래에 쪽 번호, 제목으로 책갈피) → HTML 옆에 같은 이름 .pdf (-o 로 바꿀 수 있음)

배율 0.8(기본) = 배치 폭 약 890px → 노트북 화면과 같은 배치로 찍히고, 본문 글자는 약 10pt.
HTML이 옛 hanbook.js로 만들어졌으면(인쇄 모드 없음) 먼저 engine/build.py로 다시 만든다.
"""
import argparse
import html as htmlmod
import os
import sys


# hanbook.css의 @page{margin:12mm 11mm 15mm}와 같게 (아래 15mm에 쪽 번호)
MARGIN = {"top": "12mm", "bottom": "15mm", "left": "11mm", "right": "11mm"}
A4_W_MM, SIDE_MM = 210, 11 + 11

FOOTER = ('<div style="width:100%;box-sizing:border-box;padding:0 11mm;font-size:7.5pt;color:#8A929D;'
          'font-family:\'Pretendard\',\'Malgun Gothic\',\'Apple SD Gothic Neo\',sans-serif;'
          'display:flex;justify-content:space-between;gap:12px">'
          '<span>{title}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>')

# 인쇄 모드가 만든 것 세기 (보고용)
STATS_JS = """() => ({
  quiz: document.querySelectorAll('.hbp-quiz').length,
  questions: document.querySelectorAll('.hbp-qi').length,
  answers: document.querySelectorAll('.hbp-a').length,
  flash: document.querySelectorAll('.hbp-ftable tbody tr, .hbp-fc').length,
  terms: document.querySelectorAll('.hbp-gl .gl-term').length,
  captions: document.querySelectorAll('.hbp-cap').length,
  details: document.querySelectorAll('details').length,
  closed: document.querySelectorAll('details:not([open])').length,
  brokenImg: Array.from(document.images).filter(i => i.complete && i.naturalWidth === 0).length
})"""


def launch(p):
    last = None
    for kw in ({}, {"channel": "chrome"}, {"channel": "msedge"}):
        try:
            return p.chromium.launch(**kw)
        except Exception as e:  # 다음 브라우저로
            last = e
    raise last


def export(browser, src, out, scale=0.8):
    src = os.path.abspath(src)
    url = "file:///" + src.replace("\\", "/")
    layout_w = round((A4_W_MM - SIDE_MM) / 25.4 * 96 / scale)   # 인쇄 배치 폭(px)과 같은 창 폭으로 연다
    ctx = browser.new_context(viewport={"width": layout_w, "height": 1200}, color_scheme="light",
                              device_scale_factor=1, reduced_motion="reduce")
    pg = ctx.new_page()
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    try:
        pg.goto(url, wait_until="load", timeout=90000)
        pg.wait_for_function("() => window.__hbDone === true", timeout=30000)
        if not pg.evaluate("() => !!(window.HBprint && window.HBprint.enter)"):
            raise RuntimeError("인쇄 모드가 없는 옛 HTML이에요. 먼저 python engine/build.py <정리본 폴더> 로 다시 만드세요.")
        pg.emulate_media(media="print", color_scheme="light")
        pg.evaluate("() => window.HBprint.enter()")
        # 인쇄 배치에서 새로 보이는 글자의 글꼴·사본 속 그림까지 다 받을 때까지
        pg.evaluate("async () => { document.body.getBoundingClientRect(); await document.fonts.ready; }")
        pg.wait_for_function("() => Array.from(document.images).every(i => i.complete)", timeout=60000)
        pg.wait_for_timeout(400)
        pg.evaluate("async () => { document.body.getBoundingClientRect(); await document.fonts.ready; }")
        stats = pg.evaluate(STATS_JS)
        title = pg.title()
        data = pg.pdf(format="A4", print_background=True, margin=MARGIN, scale=scale,
                      display_header_footer=True, header_template="<span></span>",
                      footer_template=FOOTER.format(title=htmlmod.escape(title)),
                      outline=True, tagged=True)
    finally:
        ctx.close()
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    tmp = out + ".part"
    with open(tmp, "wb") as f:
        f.write(data)
    try:
        os.replace(tmp, out)
    except PermissionError:
        os.remove(tmp)
        raise RuntimeError(f"저장 못 함(파일이 다른 프로그램에서 열려 있나요?): {out}")
    pages = None
    try:
        import fitz  # PyMuPDF가 있으면 쪽 수도
        with fitz.open(out) as d:
            pages = d.page_count
    except Exception:
        pass
    return {"out": out, "bytes": os.path.getsize(out), "pages": pages, "stats": stats, "errors": errs}


def main(argv):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    ap = argparse.ArgumentParser(description="정리본 HTML → PDF본 (A4)")
    ap.add_argument("html", nargs="*", help="정리본 HTML (여러 개 가능)")
    ap.add_argument("-o", "--out", help="저장할 PDF (HTML 하나일 때만. 기본: HTML 옆 같은 이름 .pdf)")
    ap.add_argument("--scale", type=float, default=0.8, help="인쇄 배율 (기본 0.8)")
    a = ap.parse_args(argv)
    files = a.html
    if not files:
        ap.print_help()
        return 1
    if a.out and len(files) > 1:
        ap.error("-o 는 HTML 하나일 때만 써요")
    if not files:
        print("만들 HTML이 없어요.")
        return 1
    from playwright.sync_api import sync_playwright
    bad = 0
    with sync_playwright() as p:
        b = launch(p)
        for f in files:
            out = a.out or os.path.splitext(f)[0] + ".pdf"
            try:
                r = export(b, f, out, a.scale)
            except Exception as e:
                bad += 1
                print(f"실패 {f}\n     {e}")
                continue
            s = r["stats"]
            print(f"저장 {r['out']}  ({r['pages'] or '?'}쪽, {r['bytes'] / 1048576:.1f} MB) "
                  f"문제 {s['questions']}개/{s['quiz']}묶음 · 정답 {s['answers']} · 카드 {s['flash']} · 용어 {s['terms']} · "
                  f"안내 {s['captions']} · 안 펼친 접기 {s['closed']} · 깨진 그림 {s['brokenImg']} · 콘솔 오류 {len(r['errors'])}")
            for e in r["errors"][:5]:
                print("     콘솔:", e[:200])
        b.close()
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
