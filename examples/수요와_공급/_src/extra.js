/* 수요와 공급 예시 — 움직이는 그래프 (extra.js)
   page.html 안의 빈 상자 <div class="wg" data-wg="sd" data-mode="shift|price">를 찾아 슬라이더·그래프·결과 칸을 채운다.
   - 제목(.ttl)·설명(.how)·근거 칩은 page.html에 글로 쓰고, 여기서는 움직이는 부분만 붙인다.
   - hanbook.js가 기본 부품을 다 그린 뒤 window.HBextra.init()을 한 번 부른다.
   - 바깥 라이브러리 없이 SVG만 쓴다. 색은 CSS 변수(extra.css)라서 어둡게 모드도 저절로 맞는다.
   숫자 모델은 note.md 42~44줄: Qd = 100 − 10P, Qs = −20 + 20P (P: 천 원, Q: 그릇). */
window.HBextra = (function () {
  "use strict";

  /* ---------- 1. 숫자 모델 ---------- */
  // 곡선을 '옮긴다' = 모든 가격에서 사려는(팔려는) 양을 shift 그릇만큼 더한다 → 그래프에서는 옆으로 평행 이동
  var M = { a: 100, b: 10, c: -20, d: 20 };
  function demandQ(p, shift) { return M.a + shift - M.b * p; }
  function supplyQ(p, shift) { return M.c + shift + M.d * p; }
  function equilibrium(dShift, sShift) {
    var p = (M.a + dShift - M.c - sShift) / (M.b + M.d);   // 두 식이 같아지는 가격
    return { p: p, q: demandQ(p, dShift) };
  }

  /* ---------- 2. 그림 좌표 ---------- */
  var BOX = { w: 340, h: 250, l: 44, r: 12, t: 12, b: 38, qMax: 140, pMax: 10 };
  function X(q) { return BOX.l + (q / BOX.qMax) * (BOX.w - BOX.l - BOX.r); }
  function Y(p) { return BOX.t + (1 - p / BOX.pMax) * (BOX.h - BOX.t - BOX.b); }
  var NS = "http://www.w3.org/2000/svg";
  var uid = 0;

  function el(tag, attrs, parent, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function won(p) { return (Math.round(p * 100) * 10).toLocaleString("ko-KR") + "원"; }
  function bowls(q) { return Math.round(q) + "그릇"; }

  // 축·눈금이 있는 빈 그래프. 곡선을 그릴 칸(plot, 바깥은 잘림)을 돌려준다.
  function frame(host, label) {
    var id = "sd-clip-" + (++uid);
    var svg = el("svg", { viewBox: "0 0 " + BOX.w + " " + BOX.h, class: "sd", role: "img", "aria-label": label });
    var clip = el("clipPath", { id: id }, el("defs", {}, svg));
    el("rect", { x: BOX.l, y: BOX.t, width: X(BOX.qMax) - BOX.l, height: Y(0) - BOX.t }, clip);
    for (var p = 2; p <= BOX.pMax; p += 2) {
      el("line", { x1: BOX.l, x2: X(BOX.qMax), y1: Y(p), y2: Y(p), class: "grid" }, svg);
      el("text", { x: BOX.l - 6, y: Y(p) + 4, "text-anchor": "end", class: "tick" }, svg, p);
    }
    for (var q = 20; q <= BOX.qMax; q += 20) {
      el("text", { x: X(q), y: Y(0) + 15, "text-anchor": "middle", class: "tick" }, svg, q);
    }
    el("line", { x1: BOX.l, y1: BOX.t, x2: BOX.l, y2: Y(0), class: "axis" }, svg);
    el("line", { x1: BOX.l, y1: Y(0), x2: X(BOX.qMax), y2: Y(0), class: "axis" }, svg);
    el("text", { x: BOX.l - 6, y: Y(0) + 15, "text-anchor": "end", class: "tick" }, svg, 0);
    el("text", { x: X(BOX.qMax), y: BOX.h - 3, "text-anchor": "end", class: "axl" }, svg, "거래량 Q (그릇)");
    el("text", { x: 4, y: BOX.t + 2, class: "axl", transform: "rotate(-90 4 " + (BOX.t + 2) + ")", "text-anchor": "end", dy: "0.8em" }, svg, "가격 P (천 원)");
    var plot = el("g", { "clip-path": "url(#" + id + ")" }, svg);
    host.appendChild(svg);
    return { svg: svg, plot: plot };
  }

  // 직선 하나: 가격 → 양 함수를 받아 그래프 밖까지 길게 긋고, 바깥은 clipPath가 자른다.
  function curve(g, qOfP, cls) {
    var p0 = -3, p1 = BOX.pMax + 3;
    el("line", { x1: X(qOfP(p0)), y1: Y(p0), x2: X(qOfP(p1)), y2: Y(p1), class: cls }, g);
  }
  function point(g, q, p, cls, name) {
    el("line", { x1: X(q), y1: Y(p), x2: X(q), y2: Y(0), class: "guide " + cls }, g);
    el("line", { x1: BOX.l, y1: Y(p), x2: X(q), y2: Y(p), class: "guide " + cls }, g);
    el("circle", { cx: X(q), cy: Y(p), r: 5, class: "pt " + cls }, g);
    if (name) el("text", { x: X(q) + 8, y: Y(p) - 8, class: "pname " + cls }, g, name);
  }
  function curveLabels(g, dShift, sShift, prime) {
    var pd = 0.9, qs = 126;                       // 수요는 아래쪽, 공급은 오른쪽 끝 근처에 이름표
    el("text", { x: X(demandQ(pd, dShift)) + 4, y: Y(pd) - 6, class: "lab d" }, g, "D" + prime);
    el("text", { x: X(qs) - 4, y: Y((qs - M.c - sShift) / M.d) - 8, class: "lab s", "text-anchor": "end" }, g, "S" + prime);
  }

  // 슬라이더 한 줄: 위에 이름과 지금 값, 아래에 폭 전체를 쓰는 슬라이더 (폰에서 손가락으로 밀기 쉽게)
  function rangeRow(label, min, max, step, value, unitFn) {
    var row = document.createElement("label");
    row.className = "sd-range";
    row.innerHTML = '<span class="top"><b class="rl"></b><output class="rv"></output></span>' +
      '<input type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + value + '">';
    row.querySelector(".rl").textContent = label;
    var input = row.querySelector("input"), out = row.querySelector("output");
    input.setAttribute("aria-label", label);
    function show() { out.textContent = unitFn(+input.value); }
    input.addEventListener("input", show);
    show();
    return { row: row, input: input, refresh: show };
  }

  /* ---------- 3. 위젯 A: 수요·공급 곡선 옮기기 (data-mode="shift") ---------- */
  function shiftWidget(root) {
    var base = equilibrium(0, 0);
    var signed = function (v) { return v === 0 ? "그대로" : (v > 0 ? "+" + v + "그릇 (오른쪽 → 증가)" : v + "그릇 (왼쪽 → 감소)"); };
    var rd = rangeRow("수요 옮기기", -30, 30, 5, 0, signed);
    var rs = rangeRow("공급 옮기기", -30, 30, 5, 0, signed);
    var presets = [
      ["처음으로", 0, 0],
      ["소득이 늘었다 (정상재)", 20, 0],
      ["재료값이 올랐다", 0, -30],
      ["새 기계로 더 빨리 만든다", 0, 30],
      ["둘 다 늘었다 · 수요가 더 많이", 30, 10],
      ["둘 다 늘었다 · 공급이 더 많이", 10, 30]
    ];
    var seg = document.createElement("div");
    seg.className = "seg";
    presets.forEach(function (pr) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "hb-btn"; b.textContent = pr[0];
      b.addEventListener("click", function () {
        rd.input.value = pr[1]; rs.input.value = pr[2];
        rd.refresh(); rs.refresh(); draw();
        seg.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      });
      seg.appendChild(b);
    });
    var fig = frame(root, "수요·공급 그래프");
    var out = document.createElement("div");
    out.className = "out"; out.setAttribute("aria-live", "polite");
    root.append(rd.row, rs.row, seg, out);
    var layer = el("g", {}, fig.plot);

    function arrow(now, before) {
      var d = now - before;
      return Math.abs(d) < 0.005 ? '<span class="same">그대로</span>' : d > 0 ? '<span class="up">▲</span>' : '<span class="dn">▼</span>';
    }
    function why(ds, ss) {
      if (ds === 0 && ss === 0) return "슬라이더를 밀거나 위 버튼을 눌러 봐.";
      if (ds !== 0 && ss === 0) return ds > 0 ? "수요 증가 → 가격 오름, 거래량 늘어남 <span class=\"ts\">노트 37줄</span>" : "수요 감소 → 가격 내림, 거래량 줄어듦 <span class=\"ts\">노트 37줄</span>";
      if (ds === 0 && ss !== 0) return ss > 0 ? "공급 증가 → 가격 내림, 거래량 늘어남 <span class=\"ts\">노트 38줄</span>" : "공급 감소 → 가격 오름, 거래량 줄어듦 <span class=\"ts\">노트 38줄</span>";
      if (ds > 0 && ss > 0) return "둘 다 늘면 거래량은 늘어. 가격은 어느 쪽이 더 많이 움직였느냐에 따라 달라져서 미리 알 수 없어 <span class=\"ts\">노트 39줄</span>";
      return "둘 다 움직였어. 3단계로 하나씩: 수요 쪽 효과와 공급 쪽 효과를 따로 보고 합쳐 봐 <span class=\"ts\">노트 34~36줄</span>";
    }
    function draw() {
      var ds = +rd.input.value, ss = +rs.input.value;
      var e = equilibrium(ds, ss);
      var moved = ds !== 0 || ss !== 0;
      layer.textContent = "";
      if (moved) {                                   // 옛 곡선·옛 균형은 흐리게
        curve(layer, function (p) { return demandQ(p, 0); }, "d old");
        curve(layer, function (p) { return supplyQ(p, 0); }, "s old");
        point(layer, base.q, base.p, "old", "E");
      }
      curve(layer, function (p) { return demandQ(p, ds); }, "d");
      curve(layer, function (p) { return supplyQ(p, ss); }, "s");
      curveLabels(layer, ds, ss, ds || ss ? "′" : "");
      point(layer, e.q, e.p, "now", moved ? "E′" : "E");
      fig.svg.setAttribute("aria-label", "수요·공급 그래프. 균형가격 " + won(e.p) + ", 균형거래량 " + bowls(e.q));
      out.innerHTML =
        '<div>균형가격 <b class="big">' + won(e.p) + "</b> " + arrow(e.p, base.p) +
        ' <span class="dim">(처음 ' + won(base.p) + ")</span></div>" +
        '<div>균형거래량 <b class="big">' + bowls(e.q) + "</b> " + arrow(e.q, base.q) +
        ' <span class="dim">(처음 ' + bowls(base.q) + ")</span></div>" +
        '<p class="why">' + why(ds, ss) + "</p>";
    }
    function byHand() {                              // 손으로 밀면 상황 버튼 표시는 끈다
      seg.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
      draw();
    }
    rd.input.addEventListener("input", byHand);
    rs.input.addEventListener("input", byHand);
    draw();
  }

  /* ---------- 4. 위젯 B: 가격을 직접 정해 보기 (data-mode="price") ---------- */
  function priceWidget(root) {
    var e = equilibrium(0, 0);
    var rp = rangeRow("가격 정하기", 1, 7, 0.5, 3, function (v) { return won(v); });
    var fig = frame(root, "가격을 정했을 때 사려는 양과 팔려는 양");
    var out = document.createElement("div");
    out.className = "out"; out.setAttribute("aria-live", "polite");
    root.append(rp.row, out);
    var layer = el("g", {}, fig.plot);

    function draw() {
      var p = +rp.input.value, d = demandQ(p, 0), s = supplyQ(p, 0), gap = d - s;
      layer.textContent = "";
      curve(layer, function (x) { return demandQ(x, 0); }, "d");
      curve(layer, function (x) { return supplyQ(x, 0); }, "s");
      curveLabels(layer, 0, 0, "");
      point(layer, e.q, e.p, "old", "E");
      el("line", { x1: BOX.l, x2: X(BOX.qMax), y1: Y(p), y2: Y(p), class: "pline" }, layer);
      if (Math.abs(gap) > 0.01) {                   // 사려는 양과 팔려는 양 사이 = 모자람/남음
        el("rect", { x: X(Math.min(d, s)), y: Y(p) - 7, width: Math.abs(X(d) - X(s)), height: 14, rx: 4,
          class: gap > 0 ? "gap short" : "gap surplus" }, layer);
      }
      el("circle", { cx: X(d), cy: Y(p), r: 5, class: "pt d" }, layer);
      el("circle", { cx: X(s), cy: Y(p), r: 5, class: "pt s" }, layer);
      fig.svg.setAttribute("aria-label", "가격 " + won(p) + "에서 사려는 양 " + bowls(d) + ", 팔려는 양 " + bowls(s));
      var verdict;
      if (Math.abs(gap) < 0.01) verdict = '<b class="ok">딱 맞아 → 균형!</b> 사려는 양 = 팔려는 양 <span class="ts">노트 28줄</span>';
      else if (gap > 0) verdict = '<b class="short">' + bowls(gap) + " 모자람 (초과수요)</b> → 줄이 생기고 가격이 올라가 <span class=\"ts\">노트 30줄</span>";
      else verdict = '<b class="surplus">' + bowls(-gap) + " 남음 (초과공급)</b> → 안 팔려서 가격이 내려가 <span class=\"ts\">노트 29줄</span>";
      out.innerHTML =
        '<div class="pair"><span><i class="key d"></i>사려는 양 <b>' + bowls(d) + '</b></span><span><i class="key s"></i>팔려는 양 <b>' +
        bowls(s) + "</b></span></div><p class=\"why\">" + verdict + "</p>";
    }
    rp.input.addEventListener("input", draw);
    draw();
  }

  return {
    init: function () {
      document.querySelectorAll('.wg[data-wg="sd"]').forEach(function (root) {
        (root.getAttribute("data-mode") === "price" ? priceWidget : shiftWidget)(root);
      });
    }
  };
})();
