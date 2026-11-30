# 정리본 부품 설명서 (page.html에 쓰는 것 전부)

정리본 하나 = 폴더 하나. 원본은 `<정리본 폴더>/_src/`, 결과는 `engine/build.py`가 만드는 HTML 파일 하나.
모양·동작은 `engine/hanbook/hanbook.css`, `hanbook.js`가 맡는다. **이 두 파일은 고치지 않는다.**
정리본마다 필요한 모양·동작은 그 정리본의 `_src/extra.css`, `_src/extra.js`에만 쓴다.

## 1. 파일

```
<정리본 폴더>/
  자료/                 사용자가 준 수업 자료 복사본 (+ _text/ 뽑은 글)
  _src/page.html        뼈대: 첫 줄 메타 + 머리 + 조각 끼우기
  _src/p0_start.html …  부(section)마다 조각 하나 (짧은 이름 권장)
  _src/quiz.json …      긴 데이터 (문제·용어·카드)
  _src/extra.css        (선택) 이 정리본만의 모양
  _src/extra.js         (선택) 움직이는 그래프·계산기 (widgets.md)
  _src/그림.png          (선택) 그림 — 빌드할 때 파일 안으로 들어감
```

- 만들기: `PY engine/build.py <정리본 폴더>` → `<정리본 폴더>/result.html` (메타 `out`으로 이름 바꿈)
- 점검: `PY engine/check.py <결과 html>` → `_check/`에 사진. 자세한 건 SKILL.md 7단계.

## 2. page.html 뼈대

처음 쓸 땐 `references/page_start.html`을 `_src/page.html`로 복사해서 채운다.

```html
<!--hb {"title": "경제원론 정리본", "short": "경제원론", "desc": "한 줄 설명", "theme": "blue",
        "out": "경제원론_정리본.html", "foot": "<p>출처: …</p>"} -->
<header class="hb-top"><div class="wrap">
  <p class="eyebrow">과목 · 정리본</p>
  <h1>…, 이거 하나로 끝내기</h1>
  <p class="lede">이 파일 쓰는 법 두세 줄 (칩·시험장 답·근거 칩이 뭔지)</p>
  <div class="exam"><span class="dd" data-dday="2026-12-16"></span><span class="when">12/16 (수) 10:30</span>
    <span class="fmt">형식 · 범위 <span class="ts">근거</span></span></div>
  <div class="progress" data-progress><span class="lbl"></span><span class="track"><i></i></span></div>
  <ol class="order"><li class="key"><a href="#basics">기초</a> — …</li> …</ol>
</div></header>
<!--include p0_start.html-->
<!--include p1_basics.html-->
```

메타(첫 줄 JSON, 전부 선택)

| 키 | 뜻 |
|---|---|
| `title` | 브라우저 탭 제목 |
| `short` | 위 고정 목차 맨 앞 이름 (2~6자) |
| `desc` | 한 줄 설명 |
| `theme` | 색: `blue`(기본) `rose` `green` `amber` `violet`, 또는 `"#C2410C"` 같은 색 하나 |
| `notice` | 맨 위 "AI가 만든 정리예요. 시험 전에 원자료와 꼭 맞춰 보세요." 한 줄. 기본 켜짐. `false`면 끔, 글자를 주면 그 글로 |
| `out` | 결과 파일 이름 (정리본 폴더 안). 사용자 정리본은 `<과목>_정리본.html` 권장 |
| `foot` | 맨 아래 출처 문단 (HTML) |
| `id` | 이 기기에 기록(푼 문제·읽음)을 저장할 때 쓰는 이름. 안 주면 title |

- `data-dday="YYYY-MM-DD"` → D-12, D-DAY, 끝 으로 바뀐다. 날짜를 모르면 `<span class="dd">?</span>`처럼 글자를 넣는다.
- `<!--include 이름.html-->` 는 `_src/`의 조각을 그 자리에 끼운다(조각 안에서 또 써도 됨). 없는 조각이면 빌드가 멈춘다.

## 3. 부(section) = 목차 한 칸

```html
<section class="hb-sec" id="basics" data-nav="기초"><div class="wrap">
  <span class="part">1부 · 기초 입문</span>
  <h2>처음이면 여기부터</h2>
  <p class="sub">이 부에서 무엇을 하는지 한 줄</p>
  <div class="chunk"> … </div>
  <div class="chunk"> … </div>
</div></section>
```
- `data-nav`는 2~4자로 짧게(폰에서 가로로 밀어 봄). 끝에 '이 부분 다 읽었어요' 버튼이 자동으로 붙고, `data-nodone`이면 안 붙는다(자료·출처 칸).
- `id`는 영문 짧게. 머리의 `ol.order` 링크가 이 id를 가리킨다.
- `.chunk`는 한 덩어리(질문 하나). 덩어리 사이에 점선이 생긴다.

## 4. 글 속 부품 (HTML 클래스)

| 쓰임 | 쓰는 법 | 언제 |
|---|---|---|
| 실제 시험 용어 | `<span class="chip">구축효과</span>` | 시험지에 쓰는 진짜 용어. 쉬운 말로 먼저 풀고 칩을 붙인다 |
| 근거 칩 | `<span class="ts">3주차 01:12:40</span>` | **사실·숫자·인용마다**. 위 '근거' 버튼으로 숨길 수 있음 |
| 시험장 답 | `<div class="say"><span class="lab">시험장 답</span><p>…</p></div>` | 시험지에 그대로 쓸 문장(하다체, 정확한 용어) |
| 이 장의 질문 | `<p class="q1">…?</p>` | 덩어리 맨 앞. 처음 보는 사람이 궁금해할 질문 하나 |
| 예 | `<div class="ex"><span class="lab">예</span><p>…</p></div>` | 수업에 나온 예, 숫자 예 |
| 함정 하나 | `<div class="warn"><span class="lab">함정</span><p>…</p></div>` | 자주 헷갈리는 것 |
| 자료 밖 보충 | `<div class="ext"><span class="lab">외부보충</span><p>…</p></div>` | 자료에 없는 일반지식이 꼭 필요할 때만, 짧게 |
| 수업 중 인용 | `<blockquote class="prof"><q>…</q> <span class="ts">…</span></blockquote>` | 녹음 받아쓰기에서 강의자 말로 확인된 것만. 머리표는 '교수님'으로 나온다 |
| 공식 | `<div class="formula"><span class="nm">이름</span><span class="f">MV = PY</span><p>뜻</p></div>` | 여러 개는 `<div class="formulas">`로 감싸기 |
| 개념 카드 | `<div class="card"><h4>이름 <span class="ts">…</span></h4><dl><div><dt>뜻</dt><dd>…</dd></div><div><dt>예</dt><dd>…</dd></div><div><dt>시험에서</dt><dd>…</dd></div></dl></div>` | 기초 입문·핵심 개념. 2열은 `<div class="cards two">` |
| 접기 | `<details class="fold"><summary>제목 <span class="dim">보조</span></summary><div class="in">…</div></details>` | 길거나 덜 중요한 것(계산 풀이, 배경 이야기) |
| 형광펜 | `<span class="mark">…</span>` | 한 문단에 한 번 이하 |
| 링크 줄 | `<div class="links"><span class="lab">더 보기</span><a href="#quiz">문제</a></div>` | 같은 파일 안 다른 칸으로 |
| 움직이는 그래프·계산기 | `<div class="wg" data-wg="이름"><div class="ttl">…</div><p class="how">…</p></div>` + extra.js | widgets.md |

## 5. JSON 부품 `<script type="application/json" data-hb="종류">{…}</script>`

긴 데이터는 `_src/`에 파일로 두고 `<script type="application/json" data-hb="quiz" data-file="quiz.json"></script>`.
JSON 문법이 틀리면 빌드가 파일 이름·위치를 알려 주고 멈춘다. HTML(`<b>`, `<span class="chip">`)을 글 안에 써도 된다(따옴표는 `\"`).

- **compare** 표: `{"title", "headers": […], "rows": [[…], …], "highlightCol": 0, "narrow": true, "note", "source": {"ref": "근거"}}`
  - 3열 이하이고 칸 글이 짧으면 `"narrow": true` (안 쓰면 표가 최소 480px라 폰에서 옆으로 밀어야 보인다).
- **flow** 흐름: `{"title", "steps": [{"num", "title", "body", "tone": "navy|hit|warn"}], "note"}` — 단계·순서·인과. 폰에선 세로, 넓은 화면에선 가로.
- **glossary** 검색 사전: `{"placeholder", "groups": [{"name", "terms": [{"t": "용어", "en": "원어", "easy": "쉽게 말하면", "real": "정확한 뜻", "ex": "수업 예", "exam": "시험에서 어디", "src": "근거", "alias": ["다른 이름"]}]}]}`
- **quiz** 문제(채점·틀린 것만·섞기·답 모두 보기 내장): `{"id": "고유id", "title", "intro", "pageSize": 10, "tagFilter": true, "tagLabel": "단원", "items": […]}`
  - 선다 `{"type": "mc", "q", "options": […], "answer": 2, "explain", "src", "tag"}` — answer는 1부터
  - OX `{"type": "ox", "q", "answer": "O"|"X", "explain", "src", "tag"}`
  - 직접 쓰기(자동 채점) `{"type": "type", "q": "설명", "answer": "용어 (원어)", "accept": ["다른 표기"], "explain", "src"}` — 띄어쓰기·대소문자·괄호 무시. 용어 외우기용
  - 단답 `{"type": "short", "q", "answer", "explain", "src"}` — 답 보기 → 스스로 채점
  - 서술 `{"type": "essay", "q", "outline": ["서론 …", "본론1 …"], "keywords": ["…"], "explain", "src"}`
  - `"img": ["그림.png"]` — 빌드 때 파일 안으로 들어감
  - `"flag": "수업 강조"` + 묶음에 `"flagLabel": "● 강조만"` → 그것만 골라 풀기
- **flash** 암기 카드(뒤집기·외움 표시): `{"id", "title", "cards": [{"f": "앞", "b": "뒤", "src": "근거"}]}`
- **traps** 함정(눌러서 바른 답): `{"title", "rows": [["틀린 생각", "바른 것", "근거", "꼬리표"]]}`
- 새 종류가 필요하면 extra.js의 `window.HBextra.<종류> = (spec, scriptEl) => 요소` (widgets.md).

`id`(quiz·flash)는 정리본 안에서 겹치지 않게. 이 기기에 채점 기록을 저장할 때 쓴다.

## 6. 그림

- `<img src="그림.png" alt="설명">` — `_src/` 또는 정리본 폴더 기준 상대 경로. 큰 그림은 폭 1100px WebP로 줄여서 넣는다.
- 슬라이드 그림을 통째로 붙이지 않는다. 꼭 필요한 그림(지도·도표)만, 출처 칩과 함께.

## 7. 이 버전에 없는 것

원래 틀에 있던 회차 노트 목록(`data-hb-notes`, `data-note`), 릴스 연결(`data-reel`), 연표·지도·인물 부품(`data-viz`)은 이 레포에서 뺐다(특정 컴퓨터 폴더 구조와 큰 지도 데이터에 묶여 있어서).
쓰면 빌드가 경고한다. 대신: 연표는 flow나 compare, 시간축 그림은 extra.js 위젯, 바깥 자료는 보통 `<a href>` 링크.
