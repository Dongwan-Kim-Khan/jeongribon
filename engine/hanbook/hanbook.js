/* hanbook.js — '기말 한 권' 공용 동작 (2026-11-29)
   - 고정 목차(현재 위치 표시·읽음 ✓), 읽기 진도, 테마, D-day, 맨 위로
   - <script type="application/json" data-hb="종류"> 블록을 그린다:
     compare(표) · flow(흐름) · glossary(검색 사전) · quiz(문제: mc/ox/short/essay) · flash(암기 카드) · traps(함정)
   - 기록(푼 문제·외운 카드·읽은 부분)은 이 브라우저 localStorage에만 남는다. 없어도 페이지는 그대로 동작. */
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
