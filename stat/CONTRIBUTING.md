# StatBook 챕터 작성 가이드

## 기여물의 라이선스

기여하는 코드는 MIT, 교재 콘텐츠는 CC BY 4.0으로 제공하는 데 동의해야 합니다. HTML 안에 코드와 콘텐츠가 함께 있어도 각 부분에 해당하는 라이선스를 적용합니다. 적용 범위는 [라이선스 안내](LICENSE.md)를 참고하세요.

`index.html` + `chapters/<slug>.html` + 공통 `css/style.css`, `js/common.js`(전역 `ST`), `js/stats.js`(전역 `Stats`)로 된 정적 사이트다. classic script만 쓴다(ES module 금지). canonical·Open Graph·KaTeX·분석 태그는 서가의 `tools/build.mjs`가 만들므로 **소스에 쓰지 않는다.**

## 독자와 문체
- 독자는 **데이터로 판단해야 하지만 통계를 제대로 배운 적 없는 사람**(기획자, 마케터, 엔지니어, 연구를 시작한 학생)이다. 고등학교 수학이면 따라올 수 있어야 한다.
- **한국어 평서문(‘~다’)**. 짧고 구체적인 문장으로 쓴다. 과장, 감탄, 상투적인 도입(“오늘날 데이터의 시대에…”)과 기계적인 나열을 피한다. 각 절은 구체적인 장면이나 질문에서 시작하고, 앞 문단이 다음 문단을 부르게 쓴다.
- 새 개념은 **장면·질문 → 직관(그림이나 시뮬레이션) → 정확한 정의 → 수식(필요하면) → 실제 숫자 예 → 흔한 오해와 실무 판단** 순서로 설명한다. 정의는 쉬우면서도 **정확해야** 한다. 직관을 위해 틀린 말을 하지 않는다.
- 용어가 처음 나오면 `<span class="term">표준오차</span><span class="en">(standard error, SE)</span>`처럼 원어를 함께 쓴다. 한국통계학회 용어를 따른다(신뢰구간, 유의수준, 검정력, 귀무가설, 대립가설, 교란 변수…).
- 이 책의 공통 사례는 **가상의 온라인 서점 ‘우리 서점’**이다. 장마다 필요한 만큼만 쓰고, 제조·의료·교육 등 다른 사례도 섞는다. 우리 서점의 기준 숫자: 하루 방문자 약 10,000명, 방문자의 구매 전환율 약 4%, 주문 금액은 오른쪽 꼬리가 긴 로그정규 모양(중앙값 약 22,000원, 평균 약 28,000원), 월 구독 해지율 약 5%. 가상의 데이터라고 밝힌다.
- **실제 사건·연구·데이터를 인용하면 연도와 출처를 정확히 쓴다.** 확신이 없는 사실·수치·인용은 쓰지 않거나 가상의 예로 바꾼다. 원자료가 없는 “어느 연구에 따르면”은 금지한다.
- 통계적으로 자주 틀리는 표현을 조심한다:
  - 신뢰구간: “참값이 이 구간에 있을 확률이 95%” ✗ → “같은 방법으로 구간을 계속 만들면 95%가 참값을 포함한다” ○
  - p값: “귀무가설이 참일 확률”, “우연일 확률” ✗ → “귀무가설과 모형의 가정이 모두 맞을 때, 관측값만큼 또는 그보다 극단적인 결과가 나올 확률” ○
  - 유의하지 않음: “차이가 없다” ✗ → “이 자료로는 차이가 있다고 말하기 어렵다. 구간을 보라” ○
  - 중심극한정리: “표본이 크면 데이터가 정규분포가 된다” ✗ → “표본평균의 분포가 정규분포에 가까워진다” ○
- 앞뒤 장의 개념은 `<a href="sampling.html">7장</a>`처럼 링크로 잇는다. 이미 다룬 개념을 다시 길게 설명하지 않는다.

## 장 목록과 범위
01 intro · 02 data · 03 summary · 04 charts · 05 probability · 06 distributions · 07 sampling · 08 interval · 09 testing · 10 power · 11 compare · 12 multiple · 13 correlation · 14 regression · 15 multireg · 16 timeseries · 17 causal · 18 abtest · 19 abtraps · 20 bayes · 21 project · 22 glossary. 제목과 설명은 `js/common.js`의 `CHAPTERS`에 있다.

## 장의 분량
- 본문 절 5~8개(각 절은 깊이 있게), 시뮬레이터 4~6개, 개념 그림(SVG) 3~5개, 예측해 보기 2~3개, 핵심 정리 6~8개, 확인 퀴즈 6~8문항.
- 실무에 바로 쓰는 장에는 짧은 **코드 예**(Python의 pandas·SciPy·statsmodels, 또는 SQL)와 **판단 순서**(`ol.steps-box`)를 넣는다. 코드는 실제로 있는 함수와 인자만 쓴다.

## head 템플릿
```html
<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<title>신뢰구간 · StatBook</title>
<meta name="description" content="한 문장 설명(30~180자, 이 줄은 혼자 있어야 한다)">
<link rel="stylesheet" href="../css/style.css">
<script src="../js/common.js"></script>
<script src="../js/stats.js"></script>
<style>/* 이 장에만 필요한 스타일(없으면 생략) */</style>
<link rel="stylesheet" href="../../shared/css/book-shell.css">
<script defer src="../../shared/js/book-shell.js" data-book="stat"></script>
</head>
<body data-chapter="interval">
<main class="chapter">
  <header class="chapter-hero">
    <div class="eyebrow">Chapter 08</div>
    <h1>신뢰구간</h1>
    <p class="lead">구체적인 장면이나 질문으로 시작하는 3~5문장</p>
    <ul class="objectives"><li>할 수 있게 되는 일</li>…</ul>
  </header>
  <section id="영문-id"><h2>제목</h2> … </section>   <!-- h2 번호와 목차는 자동 생성. 모든 section에 id를 준다 -->
  <section class="keypoints" id="summary"><h2>핵심 정리</h2><ol><li>…</li></ol></section>
  <section class="quiz-sec" id="quiz"><h2>확인 퀴즈</h2><div class="quiz">…</div></section>
</main>
<script>
(function () {
  "use strict";
  const S = Stats;
  // 절마다 블록 { … }으로 나눠 이름이 부딪히지 않게 한다
})();
</script>
</body>
</html>
```
`<title>`은 `CHAPTERS`의 제목과 글자가 같아야 한다(`&`는 `&amp;`).

## 수식
- 정적 HTML에만 쓴다: 인라인 `\( … \)`, 블록 `<div class="formula">\[ … \]<div class="where">기호 설명</div></div>`. 빌드가 KaTeX로 그린다. **스크립트가 만드는 글자에는 TeX를 쓰지 않는다**(유니코드 x̄, σ, √, ≤, ×를 쓴다).
- 수식 안의 `<`는 `\lt`, `&`는 `&amp;`로 쓴다. 한글은 `\text{표본 크기}`처럼 감싼다. 금액의 달러 기호는 쓰지 않는다(원화 사용).
- SVG `<text>`, `<code>`, `<pre>`, 버튼(`.opt`) 안에는 TeX를 쓰지 않는다.

## 컴포넌트
- 그림: `<figure class="diagram"><svg viewBox="0 0 800 300" role="img" aria-label="그림 설명">…</svg><figcaption><b>그림 8-1.</b> 설명</figcaption></figure>`
  - 글자가 많은 넓은 그림은 `<div style="overflow-x:auto"><svg style="min-width:560px" …></svg></div>`로 감싼다. width/height 속성은 쓰지 않는다.
  - SVG 클래스: 글자 `.t .t-dim .t-mono .t-acc`, 선 `.s-line .s-axis .s-acc .s-acc2`, 면 `.f-surface .f-elev .f-acc .f-acc2 .f-acc-soft .f-acc2-soft .f-ok-soft .f-warn-soft .f-bad-soft`. 다른 색은 `var(--c1)`~`var(--c5)`.
  - 그림 속 곡선이나 점도 대충 그리지 말고 계산한 좌표를 쓴다.
- 시뮬레이터:
```html
<div class="sim" id="sim-coverage">
  <div class="sim-head"><span class="sim-tag">SIMULATOR</span><h3>신뢰구간 100개를 만들면</h3></div>
  <div class="sim-view"><canvas id="cv-cov"></canvas></div>
  <div class="legend"><span><i style="background:var(--c1)"></i>참값을 포함</span></div>   <!-- 계열이 둘 이상이면 범례 -->
  <div class="sim-controls">
    <label class="ctrl"><span>표본 크기 n <output id="cov-n-out"></output></span><input type="range" id="cov-n" min="5" max="200" value="20"></label>
    <div class="ctrl"><span>신뢰수준</span><div class="seg" id="cov-conf"><button data-value="0.9">90%</button><button data-value="0.95" class="on">95%</button></div></div>
    <label class="check"><input type="checkbox" id="cov-sort"> 크기순 정렬</label>
    <div class="btn-row"><button class="btn primary" id="cov-go">100개 더 뽑기</button><button class="btn" id="cov-reset">처음부터</button></div>
  </div>
  <div class="sim-readout"><div class="stat"><span class="k">포함 비율</span><span class="v" id="cov-o1">—</span></div></div>
  <div class="sim-note"><b>해볼 것:</b> 구체적인 조작 → 관찰할 점. 모형의 가정이나 단순화한 점.</div>
</div>
```
  - 넓은 화면에서 조작부를 오른쪽에 두려면 `.sim-view`와 `.sim-controls`를 `<div class="sim-body side">`로 감싼다. 시뮬레이터 id는 `sim-`으로 시작하고, 다른 id는 장 안에서 짧은 접두어로 구분한다. 추가 표는 `.sim-panel`에 넣는다.
- 콜아웃: `.callout`(기본) `.tip` `.warn` `.analogy`(비유) `.deep`(더 알아보기). 모두 `<div class="callout tip"><strong>제목</strong><p>…</p></div>` 형태.
- 표 `<div class="table-wrap"><table>…</table></div>`(숫자 칸 `td.num`), 판단 순서 `<ol class="steps-box"><li>…</li></ol>`, 코드 `<pre class="codebox">…</pre>`(`<span class="k">` 키워드, `.c` 주석, `.s` 문자열, `.n` 숫자. `<`는 `&lt;`).
- 예측해 보기: 시뮬레이터 **앞**에 두어 먼저 예측하고 확인하게 한다.
```html
<div class="whatif quiz-q"><div class="wi-head">예측해 보기</div><p class="wi-q">질문</p><p class="wi-hint">어느 시뮬레이터로 확인할지</p><div class="opts">
  <button class="opt">…</button><button class="opt" data-correct>…</button>
</div><div class="quiz-exp">해설</div></div>
```
- 퀴즈: `<div class="quiz-q"><p>질문</p><div class="opts"><button class="opt">…</button>…</div><div class="quiz-exp">해설(왜 다른 보기가 틀렸는지도)</div></div>`. 보기는 4개, 정답은 `data-correct` 하나다. **정답 위치를 고루 섞고, 정답만 유난히 길지 않게 쓴다.** 용어 암기보다 상황 판단과 해석을 묻는다.

## 시뮬레이터 원칙
- **진짜로 계산한다.** 표본을 실제로 뽑고 검정을 실제로 계산한다. 결과를 미리 정해 둔 애니메이션은 금지한다.
- 계산은 `Stats`(아래)를 쓴다. 난수는 `Stats.rng(seed)`만 쓰고 `Math.random`은 쓰지 않는다. “다시 뽑기”는 시드를 1 올린다. 페이지를 열면 빈 화면이 아니라 의미 있는 첫 결과가 보여야 한다.
- 슬라이더를 움직일 때마다 다시 계산하므로 한 번의 계산은 50 ms 안팎으로 끝나게 한다. 더 큰 시뮬레이션은 버튼으로 실행하거나 `ST.loop`로 나눠 누적한다.
- 슬라이더의 **모든 값**에서 NaN·Infinity가 나오지 않아야 한다(0명, 전원 성공, 분산 0 같은 경우 처리).
- 점을 끌 때는 `ST.drag`, 값을 읽을 때는 `ST.tip`을 쓴다. 손가락으로도 조작할 수 있어야 한다.
- 차트: 색은 `ST.palette()`의 `c1`~`c5`를 **항상 같은 순서·같은 의미**로 쓴다(대조군·집단 A = `c1`, 실험군·집단 B = `c2`, 강조 = `c3`). 좋고 나쁨은 `ok`/`warn`/`bad`로 표시하되 글자나 모양도 함께 쓴다. 글자는 `text`/`dim` 색으로 쓴다. 축을 두 개 겹치지 않고, 막대 축은 0에서 시작한다. 축 이름과 단위를 쓴다(착시를 보여 주는 4장 예시는 예외).

## JS 헬퍼
`js/common.js`(전역 `ST`)
- `ST.canvas("#id" 또는 요소, (ctx, w, h) => {}, {aspect, height, minHeight, maxHeight})` → `{redraw()}`. 만들 때 즉시 한 번 그리므로, **그리기에 쓰는 변수와 컨트롤을 먼저 만든다.** 모바일(폭 약 330px)에서도 글자가 겹치지 않게 `w < 480`을 확인한다.
- `ST.chart(ctx, box|null, {x:[a,b], y:[a,b], logX, logY, xLabel, yLabel, xTicks, yTicks, xFmt, yFmt, series:[{data:[[x,y]], color, width, dash, fill}], vlines:[{x,color,label,dash}], hlines:[{y,…}], points:[{x,y,color,r,label}], bands:[{x0,x1,color}]})` → `{X, Y, box}`(데이터→픽셀). box는 `{x,y,w,h}`이며 아래쪽에 46px, 왼쪽에 58px 여백이 필요하다. vline 이름표는 선 오른쪽 위에 적히므로 겹치지 않게 한다.
- `ST.bars(ctx, ch, [[x0, x1, y], …], {color | (i, bar) => color, alpha, gap})`, `ST.interval(ctx, ch, y, lo, hi, mid, {color, cap, r, width})`
- `ST.tip("#id", (x, y) => html|null)`, `ST.drag("#id", {hit(x, y) → 대상|null, move(대상, x, y), end, empty(x, y)})`(픽셀 좌표)
- `ST.loop(요소, (dt, t) => {})` → `{start, stop, toggle, running}`(화면에 보일 때만 돈다. 만들면 바로 시작한다)
- `ST.range(id, v => 글자, v => {})` → `get()`, `get.set(v)`. `ST.seg(id, v => {})` → `get()`, `get.set(v)`. `ST.stat(id, html)`
- 그리기 `ST.text(ctx, 글, x, y, {align, size, bold, color, mono, base})`, `ST.arrow(ctx, x1, y1, x2, y2, {color, lw, dash, head})`, `ST.box`, `ST.rrect`
- 표기 `ST.fmt(x, 유효자리)`, `ST.num(x, 소수)`(천 단위 쉼표), `ST.pct(비율, 소수)`, `ST.p(p값)`, `ST.kn(큰 수)`(만·억). 기타 `ST.palette()`, `ST.color("accent")`, `ST.clamp/lerp/map`, `ST.onTheme(cb)`

`js/stats.js`(전역 `Stats`) — 정확한 서명은 파일의 주석을 본다.
- 난수 `rng(seed)`: `r()`, `r.n r.exp r.lognormal r.gamma r.beta r.t r.binom r.pois r.int r.bern r.shuffle r.sample r.boot`
- 요약 `sum mean variance sd quantile median iqr mad trimmedMean geoMean harmMean weightedMean skew boxStats histogram kde rank cov corr spearman`, 도우미 `range linspace sorted`
- 분포 `norm t chi2 F beta binom pois expo lognorm`(각각 pdf/pmf·cdf·inv 등)
- 추론 `ciMean ciProp bootstrap tTest pairedT welch studentT cohenD propTest chi2Gof chi2Table anova mannWhitney permTest`
- 검정력 `nMeans nProps powerZ powerMeans powerProps`, 다중 비교 `bonferroni holm bh`
- 모델 `ols line logit sigmoid inverse`, 시계열 `acf movingAverage ses`
- 한 장에서만 쓰는 계산은 그 장의 스크립트에 **최상위에서 두 칸 들여 쓴 이름 있는 함수**(`\n  function name(…) { … \n  }`)로 쓴다. 그래야 검사 스크립트가 `c.fn("name")`으로 꺼내 검증할 수 있다.

## 검사
본문에 적은 **모든 예제 계산값**은 `scripts/check-<slug>.cjs`가 다시 계산해 확인한다. `scripts/lib/chapter.cjs`의 `check(slug)`를 쓴다(사용법은 파일 머리말). 본문 숫자를 바꾸면 검사도 같이 바뀌어야 한다. 장 안에서 새로 만든 계산 함수는 독립적인 방법(전수 계산, 수치 적분, 시뮬레이션)으로 검증한다.

```bash
node stat/scripts/check-structure.cjs interval   # 구조 검사(slug를 빼면 전체)
node stat/scripts/check-interval.cjs             # 숫자 검사
node tools/browser-check.cjs stat/chapters/interval   # 데스크톱·모바일 오류, 가로 넘침, NaN
npm test && npm run build
```

## 용어집
`js/terms.js`의 `BOOK_GLOSSARY.terms`에 `{"ko","en","abbr","def","chapters":["slug"]}`로 추가한다. 본문의 용어에 뜻풀이가 자동으로 붙는다. 정의는 1~2문장으로, 그 자체로 이해되게 쓴다. 흔한 일반어(데이터, 값, 모델 등 한 낱말)는 본문 곳곳에 밑줄이 생기므로 표제어로 넣지 않는다.
