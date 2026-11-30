# -*- coding: utf-8 -*-
"""check.py — 만든 정리본을 휴대폰·태블릿·노트북 폭으로 열어 보고 문제를 찾는다.

사용:  python engine/check.py <결과 html>                      예) python engine/check.py examples/수요와_공급/result.html
       python engine/check.py <결과 html> --shots <폴더>       화면 사진을 다른 곳에 저장 (기본: 결과 옆 _check/)
       python engine/check.py <결과 html> --no-click           버튼·슬라이더를 눌러 보지 않음

보는 것 (폰 390 밝게·어둡게, 태블릿 768, 노트북 1280):
  콘솔 오류 0 · 페이지 가로 넘침 0 · 깨진 그림 0 · 부품 오류 상자 0 · 빈 위젯 0 · window.__hbDone
  기본으로 문제 첫 보기, 암기 카드, 함정, 위젯 버튼·슬라이더를 눌러 보고 그 뒤에도 오류가 없는지 본다.
저장하는 사진 (_check/): phone_light_top.png, phone_dark_top.png, phone_full_01.png…(3000px씩 자른 전체),
  phone_widget_N.png(처음) · phone_widget_N_moved.png(버튼·슬라이더를 끝까지 움직인 뒤),
  tablet_top.png, tablet_full_NN.png, laptop_top.png, laptop_full_NN.png  → AI가 직접 열어 보고 고친다.
"""
import argparse
import os
import sys
from pathlib import Path

SIZES = [("phone", 390, 844), ("tablet", 768, 1024), ("laptop", 1280, 900)]
PIECE = 3000       # 전체 사진 한 조각 높이(px)
MAX_PIECES = 15    # 조각은 15장까지(앞 45000px)

MEASURE = """() => {
  const W = document.documentElement.clientWidth;
  const over = [];
  document.querySelectorAll('body *').forEach(el => {
    if (el instanceof SVGElement && el.tagName.toLowerCase() !== 'svg') return;   // 그래프 속 선은 svg가 잘라 줌
    const r = el.getBoundingClientRect();
    if (r.width && r.right > W + 1) {
      let p = el.parentElement, clipped = false;
      while (p && p !== document.body) { const s = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(s.overflowX)) { clipped = true; break; } p = p.parentElement; }
      if (!clipped) over.push((el.tagName + '.' + (typeof el.className === 'string' ? el.className : '')).slice(0, 60) + ' 오른쪽 끝 ' + Math.round(r.right) + 'px');
    }
  });
  const wgs = [...document.querySelectorAll('.wg')];
  return {
    scrollW: document.documentElement.scrollWidth, W, over: over.slice(0, 8), nOver: over.length,
    broken: [...document.images].filter(i => i.complete && i.naturalWidth === 0).length,
    errBoxes: [...document.querySelectorAll('.warn')].filter(e => e.textContent.includes('부품(')).map(e => e.textContent.slice(0, 120)),
    emptyWg: wgs.filter(w => !w.querySelector('svg, canvas, input, button, select, table')).map(w => (w.getAttribute('data-wg') || '?')),
    height: document.documentElement.scrollHeight,
    secs: document.querySelectorAll('section.hb-sec').length,
    nav: document.querySelectorAll('.hb-nav a[data-for]').length,
    quiz: document.querySelectorAll('.qi').length, cards: document.querySelectorAll('.fc').length,
    terms: document.querySelectorAll('.gl-term').length, wg: wgs.length,
    ts: document.querySelectorAll('.ts').length + document.querySelectorAll('.src').length,
    notice: !!document.querySelector('.jb-notice'),
    done: window.__hbDone === true
  };
}"""

CLICK = """() => {
  const b = document.querySelector('.qi-ops button, .qi-ox button'); if (b) b.click();
  const f = document.querySelector('.fc'); if (f) f.click();
  const t = document.querySelector('.trap .w'); if (t) t.click();
  document.querySelectorAll('.wg button').forEach((x, i) => { if (i < 40) x.click(); });
  document.querySelectorAll('.wg input[type=range]').forEach(r => {
    for (const v of [r.min || 0, r.max || 100]) { r.value = v; r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); }
  });
  document.querySelectorAll('.wg select').forEach(s => { if (s.options.length > 1) { s.selectedIndex = s.options.length - 1; s.dispatchEvent(new Event('change', {bubbles: true})); } });
  const th = document.getElementById('hb-theme'); if (th) { th.click(); th.click(); }
  const g = document.querySelector('.gl-search input'); if (g) { g.value = '가'; g.dispatchEvent(new Event('input', {bubbles: true})); g.value = ''; g.dispatchEvent(new Event('input', {bubbles: true})); }
}"""

def shoot_widgets(pg, shots, suffix):
    """위젯(.wg)마다 사진 한 장. suffix "" = 처음 모습, "_moved" = 버튼·슬라이더를 끝까지 움직인 뒤."""
    out = []
    for i, el in enumerate(pg.query_selector_all(".wg"), 1):
        try:
            el.scroll_into_view_if_needed()
            f = shots / f"phone_widget_{i}{suffix}.png"
            el.screenshot(path=str(f))
            out.append(f)
        except Exception:
            pass
    return out


def launch(p):
    want = os.environ.get("CHECK_BROWSER")
    tried = []
    for ch in ([want] if want else ["chromium", "msedge", "chrome"]):
        try:
            return p.chromium.launch(**({} if ch == "chromium" else {"channel": ch}))
        except Exception as e:
            tried.append(f"{ch}: {str(e).splitlines()[0][:80]}")
    sys.exit("화면을 열어 볼 브라우저를 못 찾았어요.\n  " + "\n  ".join(tried) +
             "\n→ 가상환경 파이썬으로 -m playwright install chromium 을 실행하세요.")


def main():
    for s in (sys.stdout, sys.stderr):
        try:
            s.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    ap = argparse.ArgumentParser(description="정리본 화면 점검")
    ap.add_argument("html")
    ap.add_argument("--shots", help="화면 사진 폴더 (기본: 결과 옆 _check/)")
    ap.add_argument("--no-click", action="store_true", help="버튼·슬라이더를 눌러 보지 않음")
    ap.add_argument("--no-shots", action="store_true", help="사진을 저장하지 않음")
    a = ap.parse_args()

    path = Path(a.html).resolve()
    if not path.is_file():
        sys.exit(f"파일이 없어요: {a.html}")
    shots = None if a.no_shots else Path(a.shots).resolve() if a.shots else path.parent / "_check"
    if shots:
        shots.mkdir(parents=True, exist_ok=True)
        for old in shots.glob("*.png"):     # 지난번 사진이 섞이지 않게
            old.unlink()
    from playwright.sync_api import sync_playwright
    url = path.as_uri()
    bad, saved, notes = 0, [], []
    with sync_playwright() as p:
        b = launch(p)
        for name, w, hgt in SIZES:
            for scheme in (["light", "dark"] if name == "phone" else ["light"]):
                ctx = b.new_context(viewport={"width": w, "height": hgt}, color_scheme=scheme, device_scale_factor=1,
                                    is_mobile=(name == "phone"), has_touch=(name != "laptop"))
                pg = ctx.new_page()
                errs = []
                pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
                pg.on("pageerror", lambda e: errs.append(str(e)))
                pg.goto(url, wait_until="load")
                try:
                    pg.wait_for_function("() => window.__hbDone === true", timeout=20000)
                except Exception:
                    errs.append("페이지가 끝까지 그려지지 않았어요(window.__hbDone 없음). 스크립트 오류를 먼저 보세요.")
                pg.wait_for_timeout(400)
                info = pg.evaluate(MEASURE)
                if shots:
                    f = shots / f"{name}_{scheme}_top.png" if name == "phone" else shots / f"{name}_top.png"
                    pg.screenshot(path=str(f))
                    saved.append(f)
                    if name == "phone" and scheme == "light":
                        saved += shoot_widgets(pg, shots, "")
                if not a.no_click:
                    try:
                        pg.evaluate(CLICK)
                        pg.wait_for_timeout(500)
                        if shots and name == "phone" and scheme == "light":
                            saved += shoot_widgets(pg, shots, "_moved")
                        after = pg.evaluate(MEASURE)
                        info["scrollW"] = max(info["scrollW"], after["scrollW"])
                        info["errBoxes"] += after["errBoxes"]
                        info["nOver"] = max(info["nOver"], after["nOver"])
                        info["over"] = info["over"] or after["over"]
                    except Exception as e:
                        errs.append("눌러 보기 중 오류: " + str(e))
                ok = (not errs and info["done"] and info["scrollW"] <= info["W"] + 1 and not info["broken"]
                      and not info["errBoxes"] and not info["emptyWg"])
                bad += 0 if ok else 1
                print(f"{'OK ' if ok else '문제'} {name:6s} {w}x{hgt} {scheme:5s} 가로넘침={'없음' if info['scrollW'] <= info['W'] + 1 else str(info['scrollW'] - info['W']) + 'px'} "
                      f"깨진그림={info['broken']} 부품오류={len(info['errBoxes'])} 빈위젯={len(info['emptyWg'])} 콘솔오류={len(errs)} "
                      f"| 부 {info['secs']} 문제 {info['quiz']} 카드 {info['cards']} 용어 {info['terms']} 위젯 {info['wg']} 근거 {info['ts']} 높이 {info['height']}px")
                for o in info["over"]:
                    print("     넘침:", o)
                for e in info["errBoxes"]:
                    print("     부품오류:", e)
                for e in info["emptyWg"]:
                    print(f'     빈 위젯: data-wg="{e}" (extra.js가 그리지 못함)')
                for e in errs[:8]:
                    print("     콘솔:", e[:220])
                if shots and scheme == "light":
                    # 전체 화면을 위에서부터 PIECE px씩 잘라 저장 (한 장이 너무 길면 줄여 보여서 글자를 못 읽음)
                    total = pg.evaluate("document.documentElement.scrollHeight")
                    n = min(-(-total // PIECE), MAX_PIECES)
                    if -(-total // PIECE) > MAX_PIECES:
                        notes.append(f"{name} 전체 사진은 앞 {MAX_PIECES * PIECE}px까지만 찍었어요(전체 {total}px).")
                    for i in range(n):
                        f = shots / f"{name}_full_{i + 1:02d}.png"
                        top = i * PIECE
                        pg.screenshot(path=str(f), full_page=True,
                                      clip={"x": 0, "y": top, "width": w, "height": min(PIECE, total - top)})
                        saved.append(f)
                if name == "phone" and scheme == "light":
                    if not info["notice"]:
                        notes.append("맨 위 'AI가 만든 정리예요' 줄이 꺼져 있어요(메타 notice:false). 남에게 줄 거면 켜 두세요.")
                    if info["ts"] == 0:
                        notes.append("근거 칩이 하나도 안 보여요. 사실마다 자료 위치를 달아 주세요.")
                    if info["nav"] == 0:
                        notes.append('목차가 비었어요. <section class="hb-sec" data-nav="짧은이름">으로 부를 나눠 주세요.')
                ctx.close()
        b.close()
    for n in notes:
        print("  안내:", n)
    if saved:
        try:
            rel = shots.relative_to(Path.cwd())
        except ValueError:
            rel = shots
        print(f"사진 {len(saved)}장: {rel}  (phone_light_top → phone_dark_top → phone_widget_N(_moved) → laptop_top → phone_full_NN 순서로 열어 보세요)")
    print("결과:", "모두 통과" if not bad else f"{bad}개 화면에서 문제 — 위 줄을 보고 고친 뒤 build → check 다시")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
