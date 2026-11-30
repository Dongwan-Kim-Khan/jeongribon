# 움직이는 그래프·계산기 만들기 (extra.js)

공식이나 그래프가 있는 과목(경제·통계·물리·회계·공학 등)은 **숫자를 바꾸면 그림과 결과가 바로 바뀌는 위젯**이 정리본의 핵심이다.
읽기만 하는 요약과 다른 점이 여기서 나온다. 공식 없는 과목(법·역사·어학 등)은 위젯 없이 문제·카드·표·흐름으로 충분하다.

잘 된 예 하나: `examples/수요와_공급/_src/extra.js`(+ `extra.css`, `p4_eq.html`). 아래는 그 구조를 설명한다.

## 1. 무엇을 위젯으로 만드나

- 입력 하나를 바꾸면 결과가 바뀌는 공식: 승수, 이자율, 탄력성, 확률, 회로, 감가상각…
- 곡선이 옮겨 가는 그래프: 수요·공급, AD-AS, 비용곡선, 분포…
- 단계가 이어지는 이야기: 버튼을 누를 때마다 다음 단계가 켜지는 것(충격 → 반응 → 새 균형).
- 정리본 하나에 0~4개. 학생이 가장 헷갈려 하는 것부터. 숫자·공식은 **자료에 있는 것만** 쓴다(자료의 숫자 예를 그대로 쓰면 가장 좋다).

## 2. 짜는 법 (HTML은 글, JS는 움직이는 부분)

page.html 쪽 — 제목·설명·근거 칩은 글로 쓴다(인쇄·검색에도 남게):
```html
<div class="wg" data-wg="sd" data-mode="shift">
  <div class="ttl">움직여 보기 ② 곡선을 옮겨 봐</div>
  <p class="how">슬라이더로 … 눌러 봐. <span class="ts">노트 37~39줄</span></p>
</div>
```

extra.js 쪽 — `window.HBextra.init()`이 그 상자를 찾아 슬라이더·그림·결과 칸을 붙인다:
```js
window.HBextra = (function () {
  "use strict";
  // 1. 숫자 모델: 자료의 식을 그대로 함수로
  function demandQ(p, shift) { return 100 + shift - 10 * p; }
  function supplyQ(p, shift) { return -20 + shift + 20 * p; }
  function equilibrium(ds, ss) { var p = (120 + ds - ss) / 30; return { p: p, q: demandQ(p, ds) }; }

  // 2. 그림 좌표: viewBox 안의 고정 크기로 그리면 폰·노트북에서 저절로 늘었다 줄었다 한다
  var BOX = { w: 340, h: 250, l: 44, r: 12, t: 12, b: 38, qMax: 140, pMax: 10 };
  function X(q) { return BOX.l + q / BOX.qMax * (BOX.w - BOX.l - BOX.r); }
  function Y(p) { return BOX.t + (1 - p / BOX.pMax) * (BOX.h - BOX.t - BOX.b); }

  // 3. 위젯 하나 = 함수 하나: 입력 만들기 → 그림 틀 → draw() 를 입력마다 다시 부르기
  function shiftWidget(root) {
    var input = document.createElement("input");
    input.type = "range"; input.min = -30; input.max = 30; input.step = 5; input.setAttribute("value", 0);
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 " + BOX.w + " " + BOX.h);
    var out = document.createElement("div"); out.className = "out"; out.setAttribute("aria-live", "polite");
    root.append(svg, input, out);
    function draw() {
      var e = equilibrium(+input.value, 0);
      svg.textContent = "";                       // 다 지우고 새로 그린다 (단순하고 안 틀림)
      /* … 축, 곡선(line), 균형점(circle) … */
      out.innerHTML = '균형가격 <b class="big">' + e.p.toFixed(1) + "</b>";
    }
    input.addEventListener("input", draw);
    draw();
  }

  return {
    init: function () {
      document.querySelectorAll('.wg[data-wg="sd"]').forEach(shiftWidget);
    }
  };
})();
```
실제 예시는 이 뼈대에 축·눈금, 옛 곡선(흐린 점선), 상황 버튼(소득 증가·재료값 상승…), 결과 설명 문장과 근거 칩, 화면 읽기용 `aria-label`을 더한 것이다.

## 3. 지킬 것

- **바깥 라이브러리를 쓰지 않는다**(인터넷 없이 열려야 함). SVG + 기본 JS로 그린다. `<canvas>`도 되지만 SVG가 선명하고 색 바꾸기 쉽다.
- **색은 CSS 변수로**: extra.css에 `.sd .d{stroke:var(--accent-ui)}`처럼. 그러면 '어둡게' 모드에서 저절로 맞는다.
  쓸 수 있는 변수: `--fg --muted --faint --line --bg --panel --accent --accent-ui --tint --warn --ok --bad`.
- **폰 폭(390px)에서 먼저** 맞춘다. SVG는 `viewBox`만 주고 폭·높이는 주지 않는다(hanbook.css가 폭 100%, 최대 560px로 맞춤).
  슬라이더는 폭 전체(`width:100%`)로, 이름과 지금 값은 그 위 한 줄에. 글씨는 SVG 안에서 10~14 단위.
- 결과 칸(`.out`)에는 숫자만이 아니라 **한 문장 해석**("수요 증가 → 가격 오름, 거래량 늘어남")과 근거 칩.
- 위젯 하나당 입력은 1~3개. 상황 버튼(프리셋)이 있으면 학생이 무엇을 밀어야 할지 덜 헤맨다.
- 기본 부품을 새로 만들 땐 `HBextra.<종류> = function (spec, scriptEl) { return 요소; }` → page.html에서 `<script type="application/json" data-hb="<종류>">{…}</script>`.
- `HBextra.init()`은 기본 부품을 다 그린 뒤 한 번 불린다. 같은 위젯을 여러 개 둘 수 있게 `querySelectorAll`로 돌고, clipPath 같은 id는 번호를 붙여 겹치지 않게.
- 슬라이더 `value`는 `setAttribute("value", …)`로 준다(점검 도구가 처음 값을 알 수 있게).

## 4. 점검

`PY engine/check.py <결과 html>`이 위젯마다 사진 두 장을 남긴다.
- `phone_widget_N.png` — 처음 모습. 축 글자 겹침, 잘린 이름표, 너무 작은 글씨를 본다.
- `phone_widget_N_moved.png` — 버튼을 다 누르고 슬라이더를 끝까지 민 뒤. 곡선이 그림 밖으로 나가 이상하게 보이거나, 숫자가 NaN·음수가 되지 않는지 본다.
- 콘솔 오류, '빈 위젯'(extra.js가 그리지 못함)이 있으면 check가 '문제'로 알려 준다.
- 손으로 계산한 값 2~3개(자료의 숫자 예)와 위젯이 보여 주는 값이 같은지 직접 확인한다.
