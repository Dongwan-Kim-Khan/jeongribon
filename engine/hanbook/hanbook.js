/* hanbook.js — '기말 한 권' 공용 동작 (2026-11-29)
   - 고정 목차(현재 위치 표시·읽음 ✓), 읽기 진도, 테마, D-day, 맨 위로
   - <script type="application/json" data-hb="종류"> 블록을 그린다:
     compare(표) · flow(흐름) · glossary(검색 사전) · quiz(문제: mc/ox/short/essay) · flash(암기 카드) · traps(함정)
   - 기록(푼 문제·외운 카드·읽은 부분)은 이 브라우저 localStorage에만 남는다. 없어도 페이지는 그대로 동작.
   - 인쇄 모드(Ctrl+P·PDF본): 아래 '인쇄 모드' 블록 (window.HBprint) */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const BOOK = document.body.getAttribute("data-book") || location.pathname;
  const store = {
    get(k, d) { try { const v = localStorage.getItem("hb:" + BOOK + ":" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("hb:" + BOOK + ":" + k, JSON.stringify(v)); } catch (e) { /* 저장 못 해도 계속 */ } },
    del(k) { try { localStorage.removeItem("hb:" + BOOK + ":" + k); } catch (e) {} }
  };
  window.HBstore = store;

  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "html") e.innerHTML = v;
      else if (k === "text") e.textContent = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return e;
  }
  window.HBh = h;
  const CIRC = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧"];
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const strip = s => String(s ?? "").replace(/<[^>]+>/g, "");

  /* ---------- 테마 ---------- */
  const root = document.documentElement;
  const savedTheme = store.get("theme", null);
  if (savedTheme) root.setAttribute("data-theme", savedTheme);
  function isDark() { const t = root.getAttribute("data-theme"); return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; }
  function themeLabel(b) { b.textContent = isDark() ? "밝게" : "어둡게"; }

  /* ---------- D-day ---------- */
  function ddays() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    $$("[data-dday]").forEach(el => {
      const d = new Date(el.getAttribute("data-dday") + "T00:00:00");
      const n = Math.round((d - today) / 86400000);
      el.textContent = n > 0 ? "D-" + n : n === 0 ? "D-DAY" : "끝";
    });
  }

  /* ---------- 목차 + 진도 ---------- */
  function buildNav() {
    const nav = $(".hb-nav .wrap");
    const secs = $$("section.hb-sec[data-nav]");
    if (!nav) return;
    const links = nav.querySelector(".links-slot") || nav;
    secs.forEach(s => {
      if (!s.id) s.id = "s" + Math.random().toString(36).slice(2, 7);
      links.append(h("a", { href: "#" + s.id, "data-for": s.id }, s.getAttribute("data-nav")));
    });
    // 읽음 버튼
    const read = store.get("read", {});
    secs.forEach(s => {
      if (s.hasAttribute("data-nodone")) return;
      const w = s.querySelector(":scope > .wrap") || s;
      const btn = h("button", { type: "button", class: "hb-btn done-btn", "aria-pressed": read[s.id] ? "true" : "false" }, read[s.id] ? "다 읽음 ✓" : "이 부분 다 읽었어요");
      btn.addEventListener("click", () => {
        const r = store.get("read", {});
        r[s.id] = !r[s.id]; if (!r[s.id]) delete r[s.id];
        store.set("read", r);
        btn.setAttribute("aria-pressed", r[s.id] ? "true" : "false");
        btn.textContent = r[s.id] ? "다 읽음 ✓" : "이 부분 다 읽었어요";
        progress();
      });
      w.append(h("div", { class: "done-row" }, btn));
    });
    progress();
    // 현재 위치
    const navLinks = $$(".hb-nav a[data-for]");
    const io = new IntersectionObserver(ents => {
      ents.forEach(en => {
        if (en.isIntersecting) {
          navLinks.forEach(a => a.classList.toggle("on", a.getAttribute("data-for") === en.target.id));
          const on = navLinks.find(a => a.classList.contains("on"));
          if (on && on.scrollIntoView) { const p = on.parentElement; const x = on.offsetLeft - p.clientWidth / 2 + on.clientWidth / 2; p.scrollTo({ left: x, behavior: "smooth" }); }
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    secs.forEach(s => io.observe(s));
    // 스크롤 막대 + 맨 위로
    const bar = $(".hb-bar i"), top = $(".totop");
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      if (bar) bar.style.width = (max > 0 ? (scrollY / max) * 100 : 0) + "%";
      if (top) top.classList.toggle("show", scrollY > 900);
    };
    addEventListener("scroll", onScroll, { passive: true }); onScroll();
    if (top) top.addEventListener("click", () => scrollTo({ top: 0, behavior: "smooth" }));
  }
  function progress() {
    const secs = $$("section.hb-sec[data-nav]:not([data-nodone])");
    const read = store.get("read", {});
    const n = secs.filter(s => read[s.id]).length;
    $$(".hb-nav a[data-for]").forEach(a => a.classList.toggle("read", !!read[a.getAttribute("data-for")]));
    $$("[data-progress]").forEach(el => {
      const t = el.querySelector(".track i"), l = el.querySelector(".lbl");
      if (t) t.style.width = (secs.length ? n / secs.length * 100 : 0) + "%";
      if (l) l.textContent = `${n} / ${secs.length} 부분 읽음`;
    });
  }

  /* ---------- 표 ---------- */
  function renderCompare(spec) {
    const hl = spec.highlightCol;
    const t = h("table");
    if (spec.title) t.append(h("caption", { html: spec.title }));
    if (spec.headers) t.append(h("thead", null, h("tr", null, spec.headers.map((x, i) => h("th", { html: x, class: i === hl ? "hl" : null, style: spec.colWidths ? "width:" + spec.colWidths[i] : null })))));
    const tb = h("tbody");
    (spec.rows || []).forEach(r => {
      const cells = Array.isArray(r) ? r : r.cells;
      tb.append(h("tr", { class: r.hl ? "hl" : null }, cells.map((x, i) => h("td", { html: x, class: i === hl ? "hl" : null }))));
    });
    t.append(tb);
    const w = h("div", { class: "tbl" + (spec.narrow ? " narrow" : "") }, t);
    if (spec.note) w.append(h("p", { class: "note", html: spec.note }));
    if (spec.source && spec.source.ref) w.append(h("div", { class: "src" }, "근거 " + spec.source.ref));
    return w;
  }

  /* ---------- 흐름 ---------- */
  function renderFlow(spec) {
    const w = h("div", { class: "flow" });
    if (spec.title) w.append(h("div", { class: "ttl", html: spec.title }));
    w.append(h("ol", null, (spec.steps || []).map((s, i) => h("li", { class: s.tone || null },
      h("span", { class: "n" }, s.num || String(i + 1)), h("b", { html: s.title || "" }), s.body ? h("span", { class: "b", html: s.body }) : null))));
    if (spec.note) w.append(h("p", { class: "note", html: spec.note }));
    if (spec.source && spec.source.ref) w.append(h("p", { class: "note" }, "근거 " + spec.source.ref));
    return w;
  }

  /* ---------- 용어 사전 ---------- */
  const GL_ROWS = [["easy", "쉽게"], ["real", "정확히"], ["ex", "예"], ["exam", "시험에서"], ["src", "근거"]];
  function renderGlossary(spec) {
    const w = h("div", { class: "gl" });
    const input = h("input", { type: "search", placeholder: spec.placeholder || "용어 찾기 (예: 환율, NCO, 승수)", "aria-label": "용어 찾기" });
    const count = h("p", { class: "gl-count" });
    const body = h("div");
    w.append(h("div", { class: "gl-search" }, input), count, body);
    const groups = spec.groups || [{ name: "", terms: spec.terms || [] }];
    const total = groups.reduce((a, g) => a + g.terms.length, 0);
    function hi(text, q) {
      if (!q) return text;
      const plain = String(text);
      const re = new RegExp("(" + q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi");
      return plain.split(/(<[^>]+>)/).map(part => part.startsWith("<") ? part : part.replace(re, "<mark>$1</mark>")).join("");
    }
    function draw() {
      const q = input.value.trim();
      const ql = q.toLowerCase();
      body.innerHTML = ""; let shown = 0;
      groups.forEach(g => {
        const hits = g.terms.filter(t => !ql || strip([t.t, t.en, t.easy, t.real, t.ex, t.exam, (t.alias || []).join(" ")].join(" ")).toLowerCase().includes(ql));
        if (!hits.length) return;
        shown += hits.length;
        if (g.name) body.append(h("h3", { class: "gl-group", html: g.name }));
        body.append(h("div", { class: "gl-terms" }, hits.map(t => {
          const dl = h("dl");
          GL_ROWS.forEach(([k, lab]) => { if (t[k]) dl.append(h("div", null, h("dt", null, lab), h("dd", { html: hi(t[k], q) }))); });
          return h("div", { class: "gl-term", id: t.id || null }, h("h4", { html: hi(t.t, q) + (t.en ? ` <span class="en">${hi(t.en, q)}</span>` : "") }), dl);
        })));
      });
      count.textContent = q ? `${total}개 중 ${shown}개` : `용어 ${total}개`;
      if (!shown) body.append(h("p", { class: "gl-empty" }, "맞는 용어가 없어요. 다른 말로 찾아 보세요."));
    }
    input.addEventListener("input", draw);
    draw();
    return w;
  }

  /* ---------- 문제 ---------- */
  const norm = s => String(s ?? "").toLowerCase().replace(/<[^>]+>/g, "").replace(/[\s·・,.\-–—_'"“”‘’()（）\[\]{}<>/:;!?~]/g, "");
  function typedOk(v, it) {
    const acc = (it.accept && it.accept.length ? it.accept : [])
      .concat([strip(it.answer)], (strip(it.answer).match(/[^()（）/]+/g) || []))
      .map(norm).filter(x => x.length >= 2);
    const n = norm(v);
    return acc.some(a => n === a || (a.length >= 2 && n.includes(a) && n.length <= a.length + 6));
  }
  window.HBtypedOk = typedOk;
  function renderQuiz(spec) {
    const id = spec.id || "quiz";
    const items = (spec.items || []).map((it, i) => ({ ...it, _k: String(it.id ?? i + 1) }));
    let res = store.get("qz:" + id, {});           // {key: "ok"|"bad"}
    const pageSize = spec.pageSize || 0;
    const tags = spec.tagFilter ? Array.from(new Set(items.map(it => it.tag).filter(Boolean))) : [];
    const state = { tag: "", flag: false, wrong: false, todo: false, shuffle: false, shown: pageSize || items.length, order: items.map((_, i) => i) };
    const w = h("div", { class: "qz", id: "qz-" + id });
    const score = h("div", { class: "qz-score" });
    w.append(h("div", { class: "qz-head" }, spec.title ? h("div", { class: "ttl", html: spec.title }) : null, score));
    if (spec.intro) w.append(h("p", { class: "dim", html: spec.intro }));
    const ctrl = h("div", { class: "qz-ctrl" });
    if (tags.length) {
      const sel = h("select", { "aria-label": spec.tagLabel || "범위" }, h("option", { value: "" }, (spec.tagLabel || "범위") + ": 전체"), tags.map(t => h("option", { value: t }, t)));
      sel.addEventListener("change", () => { state.tag = sel.value; state.shown = pageSize || items.length; draw(); });
      ctrl.append(sel);
    }
    function toggle(label, key) {
      const cb = h("input", { type: "checkbox" });
      cb.addEventListener("change", () => { state[key] = cb.checked; if (key === "shuffle") reshuffle(); state.shown = pageSize || items.length; draw(); });
      return h("label", null, cb, label);
    }
    if (spec.flagLabel) ctrl.append(toggle(spec.flagLabel, "flag"));
    ctrl.append(toggle("틀린 것만", "wrong"), toggle("안 푼 것만", "todo"));
    if (items.length > 8) ctrl.append(toggle("섞기", "shuffle"));
    const showAll = h("button", { type: "button", class: "hb-btn" }, "답 모두 보기");
    let allOpen = false;
    showAll.addEventListener("click", () => { allOpen = !allOpen; showAll.textContent = allOpen ? "답 모두 숨기기" : "답 모두 보기"; draw(); });
    const reset = h("button", { type: "button", class: "hb-btn" }, "기록 지우기");
    reset.addEventListener("click", () => { if (!confirm("이 문제 묶음의 채점 기록을 지울까요?")) return; res = {}; store.set("qz:" + id, res); draw(); });
    ctrl.append(showAll, reset);
    w.append(ctrl);
    const list = h("div", { class: "qz-list" });
    const more = h("div", { class: "qz-more" });
    w.append(list, more);

    function reshuffle() {
      state.order = items.map((_, i) => i);
      if (state.shuffle) for (let i = state.order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [state.order[i], state.order[j]] = [state.order[j], state.order[i]]; }
    }
    function mark(it, v) { res[it._k] = v; store.set("qz:" + id, res); updScore(); }
    function updScore() {
      const pool = items.filter(it => !state.tag || it.tag === state.tag);
      const ok = pool.filter(it => res[it._k] === "ok").length, bad = pool.filter(it => res[it._k] === "bad").length;
      score.innerHTML = `<span class="okc">맞음 <b>${ok}</b></span><span class="badc">틀림 <b>${bad}</b></span><span>남음 <b>${pool.length - ok - bad}</b></span><span>전체 <b>${pool.length}</b></span>`;
    }
    function answerBox(it) {
      const box = h("div", { class: "qi-ans" });
      if (it.type === "mc") box.append(h("p", null, h("span", { class: "a" }, "정답 " + CIRC[it.answer - 1])));
      else if (it.type === "ox") box.append(h("p", null, h("span", { class: "a" }, "정답 " + it.answer)));
      else if (it.answer) box.append(h("p", { html: `<span class="a">답</span> ${it.answer}` }));
      if (it.outline) box.append(h("p", { html: "<b>답안 뼈대</b>" }), h("ol", null, it.outline.map(x => h("li", { html: x }))));
      if (it.keywords) box.append(h("p", { html: "<b>꼭 쓸 말</b> " + it.keywords.map(k => `<span class="chip">${k}</span>`).join(" ") }));
      if (it.explain) box.append(h("div", { html: it.explain }));
      if (it.src) box.append(h("span", { class: "src" }, "근거 " + strip(it.src)));
      return box;
    }
    function card(it, idx) {
      const r = res[it._k];
      const el = h("div", { class: "qi" + (r ? " " + r : ""), id: "q-" + id + "-" + it._k });
      const head = h("div", { class: "qi-h" }, h("span", { class: "no" }, it.num || ((spec.numPrefix || "") + (idx + 1) + ".")));
      if (it.tag) head.append(h("span", { class: "tg" }, it.tag));
      if (it.flag) head.append(h("span", { class: "tg cov" }, it.flag));
      if (it.sub) head.append(h("span", { class: "tg" }, it.sub));
      head.append(h("span", { class: "st" }, r === "ok" ? "맞음" : r === "bad" ? "틀림" : ""));
      el.append(head, h("div", { class: "qi-q", html: it.q }));
      (it.img || []).forEach(src => el.append(h("div", { class: "qi-img" }, h("img", { src, alt: "문제 그림", loading: "lazy" }))));
      const reveal = !!r || allOpen;
      if (it.type === "mc") {
        const ul = h("ul", { class: "qi-ops" });
        (it.options || []).forEach((op, i) => {
          const b = h("button", { type: "button" }, h("span", { class: "c" }, CIRC[i]), h("span", { html: op }));
          if (reveal) { b.disabled = true; if (i + 1 === it.answer) b.classList.add("right"); if (r === "bad" && it._pick === i + 1) b.classList.add("wrong"); }
          b.addEventListener("click", () => { it._pick = i + 1; mark(it, i + 1 === it.answer ? "ok" : "bad"); el.replaceWith(card(it, idx)); });
          ul.append(h("li", null, b));
        });
        el.append(ul);
      } else if (it.type === "ox") {
        const box = h("div", { class: "qi-ox" });
        ["O", "X"].forEach(v => {
          const b = h("button", { type: "button" }, v);
          if (reveal) { b.disabled = true; if (v === it.answer) b.classList.add("right"); else if (r === "bad" && it._pick === v) b.classList.add("wrong"); }
          b.addEventListener("click", () => { it._pick = v; mark(it, v === it.answer ? "ok" : "bad"); el.replaceWith(card(it, idx)); });
          box.append(b);
        });
        el.append(box);
      } else if (it.type === "type") {
        // 직접 써서 채점: 설명을 보고 용어를 친다 (띄어쓰기·대소문자·괄호 무시)
        const box = h("div", { class: "qi-type" });
        if (!reveal) {
          const inp = h("input", { type: "text", placeholder: it.placeholder || "용어를 써 봐", "aria-label": "답 쓰기", autocomplete: "off", autocapitalize: "off", spellcheck: "false" });
          const go = h("button", { type: "button", class: "hb-btn pri" }, "확인");
          const giveup = h("button", { type: "button", class: "hb-btn" }, "모르겠어");
          const check = () => { const v = inp.value; if (!v.trim()) { inp.focus(); return; } it._typed = v; mark(it, typedOk(v, it) ? "ok" : "bad"); el.replaceWith(card(it, idx)); };
          go.addEventListener("click", check);
          inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); check(); } });
          giveup.addEventListener("click", () => { it._typed = ""; mark(it, "bad"); el.replaceWith(card(it, idx)); });
          box.append(inp, go, giveup);
        } else if (it._typed != null) {
          box.append(h("span", { class: "qi-note" }, "내가 쓴 답: " + (it._typed || "(모름)")));
          if (r === "bad" && it._typed) {
            const fix = h("button", { type: "button", class: "hb-btn" }, "같은 말이야 → 맞음");
            fix.addEventListener("click", () => { mark(it, "ok"); el.replaceWith(card(it, idx)); });
            box.append(fix);
          }
        }
        el.append(box);
      } else {
        // short / essay: 먼저 머리로 답 → 답 보기 → 스스로 채점
        const act = h("div", { class: "qi-act" });
        if (!reveal && !it._open) {
          const b = h("button", { type: "button", class: "hb-btn pri" }, it.type === "essay" ? "답안 뼈대 보기" : "답 보기");
          b.addEventListener("click", () => { it._open = true; el.replaceWith(card(it, idx)); });
          act.append(b, h("span", { class: "qi-note" }, "먼저 소리 내 답해 보고 눌러요"));
        } else {
          const okb = h("button", { type: "button", class: "hb-btn", "aria-pressed": r === "ok" ? "true" : "false" }, "맞혔어요");
          const badb = h("button", { type: "button", class: "hb-btn", "aria-pressed": r === "bad" ? "true" : "false" }, "틀렸어요");
          okb.addEventListener("click", () => { mark(it, "ok"); el.replaceWith(card(it, idx)); });
          badb.addEventListener("click", () => { mark(it, "bad"); el.replaceWith(card(it, idx)); });
          act.append(h("span", { class: "qi-note" }, "스스로 채점:"), okb, badb);
        }
        el.append(act);
      }
      if (reveal || it._open) {
        el.append(answerBox(it));
        if (r && (it.type === "mc" || it.type === "ox" || it.type === "type")) {
          const again = h("button", { type: "button", class: "hb-btn" }, "다시 풀기");
          again.addEventListener("click", () => { delete res[it._k]; store.set("qz:" + id, res); updScore(); it._pick = null; el.replaceWith(card(it, idx)); });
          el.append(h("div", { class: "qi-act" }, again));
        }
      }
      return el;
    }
    function draw() {
      list.innerHTML = ""; more.innerHTML = "";
      const pool = state.order.map(i => [items[i], i]).filter(([it]) =>
        (!state.tag || it.tag === state.tag) && (!state.flag || it.flag) &&
        (!state.wrong || res[it._k] === "bad") && (!state.todo || !res[it._k]));
      pool.slice(0, state.shown).forEach(([it, i]) => list.append(card(it, i)));
      if (!pool.length) list.append(h("p", { class: "qz-empty" }, state.wrong ? "틀린 문제가 없어요." : "조건에 맞는 문제가 없어요."));
      if (pool.length > state.shown) {
        const b = h("button", { type: "button", class: "hb-btn" }, `${Math.min(pageSize, pool.length - state.shown)}문제 더 보기 (남은 ${pool.length - state.shown})`);
        b.addEventListener("click", () => { state.shown += pageSize; draw(); });
        more.append(b);
      }
      updScore();
    }
    draw();
    return w;
  }

  /* ---------- 암기 카드 ---------- */
  function renderFlash(spec) {
    const id = spec.id || "flash";
    let known = store.get("fc:" + id, {});
    const w = h("div", { class: "fcw" });
    const info = h("span", { class: "dim" });
    const only = h("input", { type: "checkbox" });
    const head = h("div", { class: "fc-head" }, spec.title ? h("div", { class: "ttl", html: spec.title }) : null, info,
      h("label", { class: "hb-btn" }, only, " 못 외운 것만"));
    const flipAll = h("button", { type: "button", class: "hb-btn" }, "전부 뒤집기");
    head.append(flipAll);
    const grid = h("div", { class: "fc-grid" });
    w.append(head, grid);
    let flipped = false;
    function draw() {
      grid.innerHTML = "";
      const cards = (spec.cards || []).map((c, i) => [c, String(c.id ?? i)]).filter(([c, k]) => !only.checked || !known[k]);
      cards.forEach(([c, k]) => {
        const fc = h("div", { class: "fc" + (known[k] ? " known" : "") + (flipped ? " flip" : ""), tabindex: "0", role: "button", "aria-label": strip(c.f) + " 카드 뒤집기" });
        const kb = h("button", { type: "button", class: "hb-btn kbtn", "aria-pressed": known[k] ? "true" : "false" }, known[k] ? "다시 볼래" : "외웠어");
        kb.addEventListener("click", e => { e.stopPropagation(); if (known[k]) delete known[k]; else known[k] = 1; store.set("fc:" + id, known); draw(); });
        fc.append(h("div", { class: "in" },
          h("div", { class: "face front" }, h("b", { html: c.f }), h("span", { class: "hint" }, "눌러서 뒤집기")),
          h("div", { class: "face back" }, h("div", { html: c.b }), c.src ? h("span", { class: "src" }, strip(c.src)) : null)), kb);
        const flip = () => fc.classList.toggle("flip");
        fc.addEventListener("click", flip);
        fc.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
        grid.append(fc);
      });
      const n = Object.keys(known).length, t = (spec.cards || []).length;
      info.textContent = `${t}장 중 ${Math.min(n, t)}장 외움`;
      if (!cards.length) grid.append(h("p", { class: "dim" }, "다 외웠어요! 체크를 끄면 전부 다시 볼 수 있어요."));
    }
    only.addEventListener("change", draw);
    flipAll.addEventListener("click", () => { flipped = !flipped; flipAll.textContent = flipped ? "전부 앞면" : "전부 뒤집기"; draw(); });
    draw();
    return w;
  }

  /* ---------- 함정 ---------- */
  function renderTraps(spec) {
    const w = h("div");
    const allBtn = h("button", { type: "button", class: "hb-btn" }, "바른 답 전부 펼치기");
    const list = h("div", { class: "trap-list" });
    w.append(h("div", { class: "qz-head" }, spec.title ? h("div", { class: "ttl", html: spec.title }) : null, allBtn), list);
    (spec.rows || []).forEach(r => {
      const [wrong, right, src, tag] = Array.isArray(r) ? r : [r.wrong, r.right, r.src, r.tag];
      const t = h("div", { class: "trap" });
      const btn = h("button", { type: "button", class: "w", "aria-expanded": "false" }, h("span", { class: "x" }, "✗"), h("span", { html: wrong }), h("span", { class: "tg" }, tag || "바른 답"));
      btn.addEventListener("click", () => { t.classList.toggle("open"); btn.setAttribute("aria-expanded", t.classList.contains("open")); });
      t.append(btn, h("div", { class: "r", html: `<span class="o">✓</span>${right}${src ? ` <span class="ts">${esc(strip(src))}</span>` : ""}` }));
      list.append(t);
    });
    let open = false;
    allBtn.addEventListener("click", () => { open = !open; $$(".trap", list).forEach(t => t.classList.toggle("open", open)); allBtn.textContent = open ? "전부 접기" : "바른 답 전부 펼치기"; });
    return w;
  }

  /* ---------- 릴스 링크 ---------- */
  function reels() {
    const R = (window.HB && window.HB.reels) || null;
    $$("a[data-reel]").forEach(a => {
      const id = a.getAttribute("data-reel");
      if (!R || !R.base || !R.base.length) { a.removeAttribute("href"); a.classList.add("alt"); return; }
      a.href = R.base[0].url + "#" + id;
      a.classList.add("reel");
      if (!a.textContent.trim()) a.textContent = (R.items && R.items[id]) || "릴스";
      a.title = "넘김에서 보기 (" + R.base[0].label + ")";
    });
    // 서버 바로가기: <a data-reel-base="0">넘김(옛 노트북)</a> · <a data-reel-base="1">이 노트북</a>
    $$("a[data-reel-base]").forEach(a => {
      const b = R && R.base && R.base[+a.getAttribute("data-reel-base")];
      if (b) { a.href = b.url; if (!a.textContent.trim()) a.textContent = b.label; } else a.remove();
    });
  }

  const RENDER = { compare: renderCompare, flow: renderFlow, glossary: renderGlossary, quiz: renderQuiz, flash: renderFlash, traps: renderTraps };
  window.HBrender = RENDER;

  /* ======================================================================
     인쇄 모드 (Ctrl+P · PDF본) — 2026-11-30
     ※ 이 블록은 혼자 돌아간다(위에서 h·$·$$·strip·CIRC·GL_ROWS·RENDER만 빌려 씀). 공개 저장소로 옮길 때 통째로 복사.
     켜기: 브라우저 인쇄 직전(beforeprint) 자동, 또는 window.HBprint.enter()  ← _shared/scripts/export_pdf.py
     끄기: afterprint 자동, 또는 window.HBprint.exit()
     켜면
       · <html class="hb-print">, 테마는 잠깐 밝게(data-theme="light"), <details>는 전부 펼침
       · 문제(quiz): 화면 부품은 숨기고 문제·보기만 있는 사본을 전부(원래 순서·같은 번호)로 그림.
         정답·해설은 맨 뒤 '정답 모음' (부 → 문제 묶음 → 번호)
       · 암기 카드(flash): 앞면 | 뒷면 표 · 용어 사전(glossary): 검색·접기 없이 전체
       · 움직이는 부품(.wg, HBextra가 그린 data-hb 부품, 연표·지도·인물 viz) 밑에 '(HTML 파일에서 직접 움직여 볼 수 있어요)'
       · 릴스·노트 바로가기(data-reel · data-reel-base · data-note)는 숨김, 그래서 비게 된 '더 보기' 줄·묶음도 숨김
       · 작은 상자·짧은 표(높이 360px 이하)와 그림·움직이는 부품(1100px 이하)에 .hbp-keep → 쪽 끝에서 두 동강 나지 않게
     새로 만든 요소는 모두 [data-hbp] (화면에서는 CSS로 늘 숨김, 끌 때 지움), 숨긴 화면 요소는 .hbp-hide.
     과목 쪽 보충: window.HBextra.print(on) 이 있으면 켤 때 true·끌 때 false로 부른다. window 'hb:print' 이벤트(detail.on)도 보낸다.
     짝 스타일: hanbook.css 맨 끝 '인쇄 모드' 블록.
     ====================================================================== */
  window.HBprint = (function () {
    // quiz·flash·glossary가 그린 요소 → 원래 JSON (사본은 화면 상태가 아니라 이것으로 그린다)
    const SPEC = new WeakMap();
    ["quiz", "flash", "glossary"].forEach(kind => {
      const f = RENDER[kind];
      RENDER[kind] = function (spec, sc) { const el = f(spec, sc); if (el && el.nodeType === 1) SPEC.set(el, spec); return el; };
    });
    const CAP = "(HTML 파일에서 직접 움직여 볼 수 있어요)";
    const doc = document.documentElement;
    let on = false, st = null;
    const P = (tag, attrs, ...kids) => h(tag, Object.assign({ "data-hbp": "" }, attrs || {}), ...kids);
    const qNum = (spec, it, i) => String(it.num || ((spec.numPrefix || "") + (i + 1) + "."));
    const qKey = (it, i) => String(it.id ?? i + 1);

    // 화면 요소에 인쇄용 class를 붙이고 기억 (끌 때 class 속성까지 원래대로)
    function tag(el, c, list) { if (el && !el.classList.contains(c)) { list.push([el, el.hasAttribute("class")]); el.classList.add(c); } }
    function hide(el) { tag(el, "hbp-hide", st.hidden); }
    // 사본을 원본 바로 뒤에 넣고 원본은 숨김. 원본이 쓰던 id는 사본으로 옮긴다(본문 안 #링크가 사본으로 가게).
    function swapIn(orig, copy) {
      [copy, ...copy.querySelectorAll("[id]")].forEach(n => {
        if (!n.id) return;
        const ex = document.getElementById(n.id);
        if (ex && ex !== n) { st.ids.push([ex, n.id]); ex.removeAttribute("id"); }
      });
      orig.after(copy);
      hide(orig);
    }
    function nearHeading(el) {
      for (let n = el; n && !(n.matches && n.matches("section.hb-sec")); n = n.parentElement) {
        for (let p = n.previousElementSibling; p; p = p.previousElementSibling) if (/^H[2-5]$/.test(p.tagName)) return p.textContent.trim();
      }
      return "";
    }
    function secLabel(sec) {
      if (!sec) return "";
      const part = sec.querySelector(".part"), h2 = sec.querySelector("h2");
      return [part && part.textContent.trim(), h2 && h2.textContent.trim()].filter(Boolean).join(" · ") || sec.getAttribute("data-nav") || "";
    }

    /* 문제 사본: 문제와 보기만 (답 상태 없음) */
    function quizCopy(spec, label, ansId) {
      const id = spec.id || "quiz";
      const w = P("div", { class: "hbp-quiz", id: "qz-" + id });
      w.append(h("div", { class: "hbp-qhead" }, spec.title ? h("b", { html: spec.title }) : h("b", null, label),
        h("a", { class: "hbp-ref", href: "#" + ansId }, "정답·해설 → 맨 뒤 ‘정답 모음’")));
      if (spec.intro) w.append(h("p", { class: "dim hbp-intro", html: spec.intro }));
      (spec.items || []).forEach((it, i) => {
        const q = h("div", { class: "hbp-qi", id: "q-" + id + "-" + qKey(it, i) });
        const hd = h("div", { class: "qi-h" }, h("span", { class: "no" }, qNum(spec, it, i)));
        if (it.tag) hd.append(h("span", { class: "tg" }, it.tag));
        if (it.flag) hd.append(h("span", { class: "tg cov" }, it.flag));
        if (it.sub) hd.append(h("span", { class: "tg" }, it.sub));
        q.append(hd, h("div", { class: "qi-q", html: it.q || "" }));
        (it.img || []).forEach(src => q.append(h("div", { class: "qi-img" }, h("img", { src, alt: "문제 그림" }))));
        if (it.type === "mc") {
          const ops = it.options || [];
          const two = ops.length >= 4 && ops.every(o => strip(o).length <= 18);
          q.append(h("ol", { class: "hbp-ops" + (two ? " two" : "") }, ops.map((o, k) => h("li", null, h("span", { class: "c" }, CIRC[k] || (k + 1) + ")"), h("span", { html: o })))));
        } else if (it.type === "ox") q.append(h("div", { class: "hbp-ox" }, "O  /  X"));
        else if (it.type === "type" || it.type === "short") q.append(h("div", { class: "hbp-line" }, "답"));
        w.append(q);
      });
      return w;
    }
    /* 정답 모음 한 줄 */
    function ansRow(spec, it, i) {
      const b = h("div", { class: "hbp-ab" });
      if (it.type === "mc") {
        b.append(h("b", { class: "a" }, CIRC[it.answer - 1] || String(it.answer)));
        const op = (it.options || [])[it.answer - 1];
        if (op) b.append(" ", h("span", { class: "opt", html: op }));
      } else if (it.type === "ox") b.append(h("b", { class: "a" }, it.answer));
      else if (it.answer) b.append(h("b", { class: "a", html: it.answer }));
      if (it.outline) b.append(h("div", { class: "hbp-ol" }, h("b", null, "답안 뼈대"), h("ol", null, it.outline.map(x => h("li", { html: x })))));
      if (it.keywords) b.append(h("p", { class: "hbp-kw", html: "<b>꼭 쓸 말</b> " + it.keywords.map(k => `<span class="chip">${k}</span>`).join(" ") }));
      if (it.explain) b.append(h("div", { class: "hbp-ex", html: it.explain }));
      if (it.src) b.append(h("span", { class: "src" }, "근거 " + strip(it.src)));
      return h("div", { class: "hbp-a" }, h("span", { class: "no" }, qNum(spec, it, i)), b);
    }
    function ansLen(it) {
      if (it.outline) return 999;
      const a = it.type === "mc" ? strip((it.options || [])[it.answer - 1] || "") : strip(String(it.answer ?? ""));
      return a.length + strip(it.explain || "").length + (it.src ? 12 : 0);
    }
    function appendix(groups) {
      if (!groups.length) return null;
      const w = P("section", { class: "hb-sec hbp-ans", id: "hbp-answers" });
      const in_ = h("div", { class: "wrap" }, h("span", { class: "part" }, "부록"), h("h2", null, "정답 모음"),
        h("p", { class: "sub" }, "본문 문제의 정답과 해설이에요. 번호는 본문 문제 번호와 같아요. 묶음 이름을 누르면 그 문제로 가요."));
      let lastSec;
      groups.forEach(g => {
        if (g.sec !== lastSec) { lastSec = g.sec; in_.append(h("h3", null, secLabel(g.sec) || "문제")); }
        const items = g.spec.items || [];
        const cols = items.length >= 6 && Math.max(0, ...items.map(ansLen)) <= 90;
        in_.append(h("h4", { id: g.ansId }, h("a", { href: "#qz-" + (g.spec.id || "quiz") }, g.label), h("span", { class: "dim" }, ` · ${items.length}문제`)),
          h("div", { class: "hbp-alist" + (cols ? " cols" : "") }, items.map((it, i) => ansRow(g.spec, it, i))));
      });
      w.append(in_);
      return w;
    }
    /* 암기 카드 → 앞면 | 뒷면 표 (짧은 카드가 많으면 2단 목록) */
    function flashCopy(spec) {
      const cards = spec.cards || [];
      const w = P("div", { class: "hbp-flash" });
      w.append(h("div", { class: "hbp-fhead" }, spec.title ? h("b", { html: spec.title }) : null, h("span", { class: "dim" }, ` ${cards.length}장 · 왼쪽 앞면, 오른쪽 뒷면`)));
      if (cards.length >= 8 && cards.every(c => strip(c.f).length <= 16 && strip(c.b).length <= 40)) {
        w.append(h("div", { class: "hbp-fcols" }, cards.map((c, i) => h("div", { class: "hbp-fc" },
          h("span", { class: "n" }, String(i + 1)), h("div", { class: "f", html: c.f }),
          h("div", { class: "b" }, h("div", { html: c.b }), c.src ? h("span", { class: "src" }, strip(c.src)) : null)))));
        return w;
      }
      w.append(h("table", { class: "hbp-ftable" },
        h("thead", null, h("tr", null, h("th", null, ""), h("th", null, "앞면"), h("th", null, "뒷면"))),
        h("tbody", null, cards.map((c, i) => h("tr", null, h("td", { class: "n" }, String(i + 1)), h("td", { class: "f", html: c.f }),
          h("td", { class: "b" }, h("div", { html: c.b }), c.src ? h("span", { class: "src" }, strip(c.src)) : null))))));
      return w;
    }
    /* 용어 사전 → 전체 목록 */
    function glossCopy(spec) {
      const groups = spec.groups || [{ name: "", terms: spec.terms || [] }];
      const w = P("div", { class: "hbp-gl" }, h("p", { class: "gl-count" }, `용어 ${groups.reduce((a, g) => a + g.terms.length, 0)}개`));
      groups.forEach(g => {
        if (g.name) w.append(h("h3", { class: "gl-group", html: g.name }));
        w.append(h("div", { class: "gl-terms" }, g.terms.map(t => {
          const dl = h("dl");
          GL_ROWS.forEach(([k, lab]) => { if (t[k]) dl.append(h("div", null, h("dt", null, lab), h("dd", { html: t[k] }))); });
          return h("div", { class: "gl-term", id: t.id || null }, h("h4", { html: t.t + (t.en ? ` <span class="en">${t.en}</span>` : "") }), dl);
        })));
      });
      return w;
    }
    /* 릴스·노트 바로가기 숨김 (PDF에서는 열리지 않음) */
    function hideLinks() {
      $$("a[data-reel], a[data-reel-base], a[data-note], .links a:not([href])").forEach(hide);
      $$(".links").forEach(row => {
        if (Array.from(row.querySelectorAll("a")).some(a => !a.classList.contains("hbp-hide"))) return;
        hide(row);
        let top = null;
        for (let p = row.parentElement; p && !p.matches("section, main, body, .wrap, .chunk, details, .card, .box, .say, .ex, .warn, .ext, li"); p = p.parentElement) {
          if (Array.from(p.children).every(k => k.classList.contains("hbp-hide") || /^H[2-6]$/.test(k.tagName))) { hide(p); top = p; } else break;
        }
        if (top && !top.parentElement.querySelector(":scope > .hbp-cap.hbp-lk")) top.after(P("p", { class: "hbp-cap hbp-lk" }, "(릴스·노트 바로가기는 HTML 파일에서 열 수 있어요)"));
      });
    }
    // 쪽 끝에서 작은 상자(테두리·둥근 바탕·왼쪽 굵은 선·짧은 표, 높이 360px 이하)와 그림·부품(1100px 이하)이 두 쪽으로 쪼개지지 않게 (.hbp-keep)
    function keepBoxes() {
      ($("main") || document.body).querySelectorAll("*").forEach(el => {
        if (!(el instanceof HTMLElement)) return;
        const ht = el.offsetHeight;
        const fig = el.matches(".wg, .viz-block, figure, .oldfig");   // 그림·움직이는 부품은 한 쪽 가까이까지 통째로
        if (!ht || ht > (fig ? 1100 : 360)) return;
        const cs = getComputedStyle(el);
        if (!/^(block|flex|grid|list-item|flow-root)$/.test(cs.display)) return;
        const px = v => parseFloat(v) || 0;
        const boxed = fig || el.matches(".tbl, table, .flow") || (px(cs.borderTopWidth) > 0 && px(cs.borderBottomWidth) > 0) || px(cs.borderLeftWidth) >= 3 ||
          (cs.backgroundColor !== "rgba(0, 0, 0, 0)" && px(cs.borderTopLeftRadius) > 0);
        if (boxed) tag(el, "hbp-keep", st.kept);
      });
    }
    function captions() {
      const builtin = new Set(["compare", "flow", "glossary", "quiz", "flash", "traps"]);
      const t = new Set($$(".wg, .viz-block.viz-map, .viz-block.viz-timeline, .viz-block.viz-people"));
      $$('script[type="application/json"][data-hb]').forEach(sc => {
        const n = sc.nextElementSibling;
        if (!builtin.has(sc.getAttribute("data-hb")) && n && n.tagName !== "SCRIPT") t.add(n);
      });
      t.forEach(el => {
        for (let p = el.parentElement; p; p = p.parentElement) if (t.has(p)) return;   // 바깥 부품에만 한 번
        if (el.closest(".hbp-hide")) return;
        el.after(P("p", { class: "hbp-cap" }, CAP));
      });
    }

    function enter() {
      if (on) return;
      on = true;
      st = { theme: doc.getAttribute("data-theme"), hidden: [], opened: [], ids: [], kept: [] };
      doc.classList.add("hb-print");
      doc.setAttribute("data-theme", "light");
      window.dispatchEvent(new Event("hb:theme"));
      $$("img[loading=lazy]").forEach(im => { im.loading = "eager"; });
      const groups = [];
      let n = 0;
      $$(".qz").forEach(el => {
        const spec = SPEC.get(el);
        if (!spec) return;
        const label = spec.title ? strip(spec.title) : (nearHeading(el) || "문제");
        const ansId = "hbp-ans-" + (++n);
        swapIn(el, quizCopy(spec, label, ansId));
        groups.push({ sec: el.closest("section.hb-sec"), label, ansId, spec });
      });
      $$(".fcw").forEach(el => { const spec = SPEC.get(el); if (spec) swapIn(el, flashCopy(spec)); });
      $$(".gl").forEach(el => { const spec = SPEC.get(el); if (spec) swapIn(el, glossCopy(spec)); });
      const ap = appendix(groups);
      if (ap) ($("main") || document.body).append(ap);
      hideLinks();
      captions();
      $$("details:not([open])").forEach(d => { d.open = true; st.opened.push(d); });
      keepBoxes();
      try { if (window.HBextra && typeof window.HBextra.print === "function") window.HBextra.print(true); } catch (e) { console.error(e); }
      window.dispatchEvent(new CustomEvent("hb:print", { detail: { on: true } }));
    }
    function exit() {
      if (!on) return;
      on = false;
      try { if (window.HBextra && typeof window.HBextra.print === "function") window.HBextra.print(false); } catch (e) { console.error(e); }
      $$("[data-hbp]").forEach(x => x.remove());
      const untag = c => ([x, had]) => { x.classList.remove(c); if (!had) x.removeAttribute("class"); };
      st.hidden.forEach(untag("hbp-hide"));
      st.kept.forEach(untag("hbp-keep"));
      st.opened.forEach(d => { d.open = false; });
      st.ids.forEach(([el, id]) => { el.id = id; });
      if (st.theme == null) doc.removeAttribute("data-theme"); else doc.setAttribute("data-theme", st.theme);
      doc.classList.remove("hb-print");
      window.dispatchEvent(new Event("hb:theme"));
      window.dispatchEvent(new CustomEvent("hb:print", { detail: { on: false } }));
      st = null;
    }
    addEventListener("beforeprint", enter);
    addEventListener("afterprint", exit);
    return { enter, exit, get on() { return on; } };
  })();
  /* ====================== 인쇄 모드 끝 ====================== */

  function init() {
    $$('script[type="application/json"][data-hb]').forEach(sc => {
      const kind = sc.getAttribute("data-hb");
      let el;
      try {
        const spec = JSON.parse(sc.textContent || "{}");
        const fn = RENDER[kind] || (window.HBextra && window.HBextra[kind]);
        if (!fn) throw new Error("모르는 부품: " + kind);
        el = fn(spec, sc);
      } catch (err) {
        el = h("div", { class: "warn" }, "부품(" + kind + ") 오류: " + err.message);
        console.error(err);
      }
      if (el) sc.insertAdjacentElement("afterend", el);
    });
    if (window.HBextra && typeof window.HBextra.init === "function") {
      try { window.HBextra.init(); } catch (err) { console.error(err); }
    }
    buildNav();
    ddays();
    reels();
    const tb = $("#hb-theme");
    if (tb) { themeLabel(tb); tb.addEventListener("click", () => { const next = isDark() ? "light" : "dark"; root.setAttribute("data-theme", next); store.set("theme", next); themeLabel(tb); window.dispatchEvent(new Event("hb:theme")); }); }
    const ts = $("#hb-ts");
    if (ts) {
      const hide = store.get("hidets", false);
      document.body.classList.toggle("hide-ts", hide); ts.setAttribute("aria-pressed", hide ? "false" : "true");
      ts.addEventListener("click", () => { const now = !document.body.classList.contains("hide-ts"); document.body.classList.toggle("hide-ts", now); store.set("hidets", now); ts.setAttribute("aria-pressed", now ? "false" : "true"); });
    }
    if (location.hash) { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) setTimeout(() => t.scrollIntoView(), 50); }
    window.__hbDone = true;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
