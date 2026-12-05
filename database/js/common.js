/* ==========================================================================
   DatabaseBook 공통 스크립트 — 전역 객체 ST
   - 레이아웃(상단바, 목차, 이전/다음, 테마) 자동 생성
   - 시뮬레이터 헬퍼: canvas, chart, range, seg, 그리기·포맷 유틸
   이 파일은 <head>에서 defer 없이 로드된다. 페이지 스크립트는 </body> 직전에 둔다.
   ========================================================================== */
(function () {
  "use strict";

  const CHAPTERS = [
    { slug: "intro",       num: "01", part: "관계형 모델과 SQL",     title: "데이터베이스란 무엇인가",     desc: "파일 대신 데이터베이스를 쓰는 이유. DBMS가 맡는 일, 스키마와 인스턴스, 데이터 독립성, 여럿이 동시에 쓰고 장애에도 남는 데이터.", tags: ["기초", "sim"] },
    { slug: "relational",  num: "02", part: "관계형 모델과 SQL",     title: "관계형 모델",                 desc: "모든 것을 표로. 릴레이션과 튜플, 키(후보·기본·외래), 무결성 제약, NULL과 3값 논리.", tags: ["모델", "sim"] },
    { slug: "algebra",     num: "03", part: "관계형 모델과 SQL",     title: "관계 대수",                   desc: "질의를 연산으로. 선택·투영·곱·조인·합집합·차집합·나눗셈, 연산 트리와 같은 결과를 내는 여러 식.", tags: ["모델", "sim"] },
    { slug: "sql",         num: "04", part: "관계형 모델과 SQL",     title: "SQL로 묻기",                  desc: "SELECT 한 문장이 실행되는 순서. WHERE와 ORDER BY, 집계와 GROUP BY·HAVING, NULL이 만드는 함정, 데이터 바꾸기.", tags: ["SQL", "sim"] },
    { slug: "join",        num: "05", part: "관계형 모델과 SQL",     title: "조인과 서브쿼리",             desc: "여러 표를 잇기. 내부·외부·셀프 조인, 조인이 행을 불리는 경우, 서브쿼리와 EXISTS, NOT IN의 NULL 함정, 집합 연산.", tags: ["SQL", "sim"] },
    { slug: "window",      num: "06", part: "관계형 모델과 SQL",     title: "윈도 함수와 재귀 쿼리",       desc: "행을 줄이지 않고 집계하기. ROW_NUMBER·RANK, 누적 합과 이동 평균, 프레임, WITH와 재귀 CTE로 계층 따라가기.", tags: ["SQL", "sim"] },
    { slug: "er",          num: "07", part: "데이터베이스 설계",     title: "개념 설계와 ER 모델",         desc: "요구 사항을 표로 옮기기. 개체와 관계, 카디널리티와 참여, 약한 개체, 다대다 관계, ER 다이어그램을 테이블로 바꾸기.", tags: ["설계", "sim"] },
    { slug: "normal",      num: "08", part: "데이터베이스 설계",     title: "함수 종속과 정규화",          desc: "중복이 부르는 이상 현상. 함수 종속과 폐포, 키 찾기, 2NF·3NF·BCNF, 무손실 분해와 종속성 보존, 일부러 하는 비정규화.", tags: ["설계", "sim"] },
    { slug: "storage",     num: "09", part: "저장과 인덱스",         title: "페이지와 버퍼 풀",            desc: "표는 디스크에 어떻게 놓이나. 저장 장치의 계층, 페이지와 슬롯, 레코드 형식, 힙 파일, 버퍼 풀과 교체 정책, 행 저장과 열 저장.", tags: ["저장", "sim"] },
    { slug: "btree",       num: "10", part: "저장과 인덱스",         title: "B+트리 인덱스",               desc: "수백만 줄에서 한 줄을 바로 찾기. B+트리의 탐색·삽입·분할·삭제, 팬아웃과 높이, 범위 검색, 대량 적재.", tags: ["인덱스", "sim"] },
    { slug: "indexdesign", num: "11", part: "저장과 인덱스",         title: "인덱스 설계",                 desc: "어떤 인덱스를 만들까. 선택도, 복합 인덱스의 열 순서, 커버링 인덱스, 클러스터형과 보조 인덱스, 해시 인덱스, 인덱스의 쓰기 비용.", tags: ["인덱스", "sim"] },
    { slug: "lsm",         num: "12", part: "저장과 인덱스",         title: "LSM 트리와 쓰기 최적화",      desc: "쓰기를 모아서 한꺼번에. 멤테이블과 SSTable, 컴팩션 전략, 블룸 필터, 쓰기·읽기·공간 증폭의 맞바꿈.", tags: ["저장", "sim"] },
    { slug: "exec",        num: "13", part: "쿼리 처리",             title: "쿼리 실행과 조인 알고리즘",   desc: "계획이 실제로 도는 방법. 반복자 모델, 외부 정렬, 중첩 루프·블록·인덱스 조인, 정렬 병합 조인, 해시 조인과 I/O 비용.", tags: ["쿼리 처리", "sim"] },
    { slug: "optimizer",   num: "14", part: "쿼리 처리",             title: "쿼리 최적화",                 desc: "같은 질의, 수천 가지 계획. 비용 모델, 통계와 히스토그램, 카디널리티 추정과 그 오차, 조인 순서 고르기, 실행 계획 읽기.", tags: ["쿼리 처리", "sim"] },
    { slug: "txn",         num: "15", part: "트랜잭션",              title: "트랜잭션과 격리 수준",        desc: "전부 아니면 전무. ACID, 동시 실행의 이상 현상(갱신 손실·더티 읽기·반복 불가능 읽기·팬텀), SQL 격리 수준.", tags: ["트랜잭션", "sim"] },
    { slug: "locking",     num: "16", part: "트랜잭션",              title: "잠금과 직렬 가능성",          desc: "동시에 해도 하나씩 한 것처럼. 스케줄과 충돌 직렬 가능성, 우선순위 그래프, 2단계 잠금, 교착 상태와 대기 그래프, 잠금 단위.", tags: ["트랜잭션", "sim"] },
    { slug: "mvcc",        num: "17", part: "트랜잭션",              title: "MVCC와 스냅숏 격리",          desc: "읽는 쪽이 쓰는 쪽을 막지 않게. 버전 사슬과 가시성 규칙, 스냅숏 격리, 쓰기 치우침, 직렬 가능 스냅숏 격리, 오래된 버전 청소.", tags: ["트랜잭션", "sim"] },
    { slug: "recovery",    num: "18", part: "트랜잭션",              title: "로그와 장애 회복",            desc: "전원이 나가도 커밋은 남는다. 선행 기록 로그(WAL), 스틸·노포스, 체크포인트, ARIES의 분석·재실행·취소, 백업과 시점 복구.", tags: ["트랜잭션", "sim"] },
    { slug: "replication", num: "19", part: "분산 데이터베이스",     title: "복제",                        desc: "데이터를 여러 곳에. 리더-팔로워 복제, 동기와 비동기, 복제 지연이 만드는 이상한 읽기, 장애 조치, 다중 리더와 정족수.", tags: ["분산", "sim"] },
    { slug: "sharding",    num: "20", part: "분산 데이터베이스",     title: "파티셔닝과 분산 트랜잭션",    desc: "한 대에 다 담을 수 없을 때. 범위·해시 파티셔닝, 일관 해싱, 핫스팟과 재분배, 2단계 커밋, 합의와 CAP.", tags: ["분산", "sim"] },
    { slug: "olap",        num: "21", part: "현대의 데이터베이스",   title: "분석용 데이터베이스",         desc: "수억 행을 훑어 집계하기. OLTP와 OLAP, 열 저장과 압축, 벡터화 실행, 스타 스키마, 구체화 뷰.", tags: ["분석", "sim"] },
    { slug: "nosql",       num: "22", part: "현대의 데이터베이스",   title: "다양한 데이터 모델",          desc: "표가 아닌 데이터. 키-값·문서·와이드 컬럼·그래프·시계열 데이터베이스, 벡터 검색, 무엇을 고를지 판단하기.", tags: ["모델", "sim"] },
    { slug: "apps",        num: "23", part: "현대의 데이터베이스",   title: "애플리케이션과 데이터베이스", desc: "코드에서 만나는 데이터베이스. 커넥션 풀, N+1 질의, 페이지네이션, SQL 인젝션, 느린 쿼리 진단과 스키마 변경.", tags: ["실무", "sim"] },
    { slug: "glossary",    num: "24", part: "현대의 데이터베이스",   title: "용어집 & 종합 퀴즈",          desc: "데이터베이스의 핵심 용어를 검색하고, 종합 퀴즈로 배운 내용을 점검하자.", tags: ["정리"] },
  ];

  const ST = (window.ST = {});
  ST.CHAPTERS = CHAPTERS;

  /* ------------------------------------------------------------ math utils */
  ST.clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  ST.lerp = (a, b, t) => a + (b - a) * t;
  ST.map = (x, a, b, c, d) => c + ((x - a) * (d - c)) / (b - a);
  /** 숫자 포맷: 유효 자리 */
  ST.fmt = function (x, digits = 3) {
    if (!isFinite(x)) return "—";
    if (x === 0) return "0";
    const a = Math.abs(x);
    if (a >= 1e5 || a < 1e-3) return x.toExponential(digits - 1).replace("e+", "e");
    return Number(x.toPrecision(digits)).toLocaleString("en-US", { maximumFractionDigits: 6 });
  };
  /** 큰 수를 한국어 단위로: ST.kn(1040000) → "104만" */
  ST.kn = function (n) {
    const a = Math.abs(n);
    if (a >= 1e12) return Number((n / 1e12).toPrecision(3)) + "조";
    if (a >= 1e8) return Number((n / 1e8).toPrecision(3)) + "억";
    if (a >= 1e4) return Number((n / 1e4).toPrecision(3)) + "만";
    return String(Math.round(n));
  };
  /** 비율 → 퍼센트: ST.pct(0.0312) → "3.12%", ST.pct(0.5, 0) → "50%" */
  ST.pct = (x, digits = 1) => (isFinite(x) ? (x * 100).toFixed(digits) + "%" : "—");
  /** p값 표기: 0.0312 → "0.031", 0.00002 → "< 0.001" */
  ST.p = (p) => (!isFinite(p) ? "—" : p < 0.001 ? "< 0.001" : p > 0.999 ? "> 0.999" : p.toFixed(3));
  /** 천 단위 쉼표 정수/소수: ST.num(12345.6, 1) → "12,345.6" */
  ST.num = (x, digits = 0) => (isFinite(x) ? x.toLocaleString("ko-KR", { minimumFractionDigits: digits, maximumFractionDigits: digits }) : "—");
  ST.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  /* ------------------------------------------------------------ canvas drawing utils */
  /** 둥근 사각형 경로 */
  ST.rrect = function (ctx, x, y, w, h, r = 6) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  };
  /** 상자 + 가운데 글자 */
  ST.box = function (ctx, x, y, w, h, o = {}) {
    const P = ST.palette();
    ST.rrect(ctx, x, y, w, h, o.r == null ? 8 : o.r);
    ctx.fillStyle = o.fill || P.surface; ctx.fill();
    if (o.stroke !== false) { ctx.strokeStyle = o.stroke || P.border; ctx.lineWidth = o.lw || 1; ctx.stroke(); }
    if (o.text != null) {
      ctx.fillStyle = o.color || P.text;
      ctx.font = (o.bold ? "700 " : "") + (o.size || 13) + "px " + (o.mono ? ST.color("mono") || "monospace" : ST.font());
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const lines = String(o.text).split("\n");
      const lh = (o.size || 13) * 1.3;
      lines.forEach((ln, i) => ctx.fillText(ln, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * lh));
    }
  };
  /** 화살표 */
  ST.arrow = function (ctx, x1, y1, x2, y2, o = {}) {
    const P = ST.palette();
    ctx.strokeStyle = ctx.fillStyle = o.color || P.dim; ctx.lineWidth = o.lw || 1.6;
    ctx.setLineDash(o.dash || []);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
    const a = Math.atan2(y2 - y1, x2 - x1), s = o.head || 8;
    ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - s * Math.cos(a - 0.45), y2 - s * Math.sin(a - 0.45)); ctx.lineTo(x2 - s * Math.cos(a + 0.45), y2 - s * Math.sin(a + 0.45)); ctx.closePath(); ctx.fill();
  };
  /** 텍스트 */
  ST.text = function (ctx, str, x, y, o = {}) {
    ctx.fillStyle = o.color || ST.color("text");
    ctx.font = (o.bold ? "700 " : o.weight ? o.weight + " " : "") + (o.size || 13) + "px " + (o.mono ? ST.color("mono") || "monospace" : ST.font());
    ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle";
    ctx.fillText(str, x, y);
  };
  ST.font = () => getComputedStyle(document.documentElement).getPropertyValue("--font") || "sans-serif";

  /* ------------------------------------------------------------ theme */
  const themeCbs = [];
  ST.onTheme = (cb) => themeCbs.push(cb);
  ST.isDark = function () {
    const t = document.documentElement.getAttribute("data-theme");
    if (t) return t === "dark";
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  };
  /** CSS 변수 값 읽기: ST.color('accent') */
  ST.color = function (name) {
    return getComputedStyle(document.documentElement).getPropertyValue("--" + name).trim();
  };
  /** 자주 쓰는 색 묶음 (테마 변경 시 다시 호출할 것) */
  ST.palette = function () {
    const c = ST.color;
    return {
      bg: c("canvas-bg"), text: c("text"), dim: c("text-dim"), faint: c("text-faint"),
      grid: c("grid"), axis: c("axis"), border: c("border"), surface: c("surface"),
      accent: c("accent"), accent2: c("accent-2"), ok: c("ok"), warn: c("warn"), bad: c("bad"),
      red: c("red"), green: c("green"), blue: c("blue"),
      // 데이터 시리즈용 기본 순서
      series: [c("c1"), c("c2"), c("c3"), c("c4"), c("c5"), c("text-dim")],
      c1: c("c1"), c2: c("c2"), c3: c("c3"), c4: c("c4"), c5: c("c5"),
      onAccent: c("on-accent"),
    };
  };
  function applyTheme(t) {
    if (t) document.documentElement.setAttribute("data-theme", t);
    else document.documentElement.removeAttribute("data-theme");
    themeCbs.forEach((cb) => { try { cb(); } catch (e) { console.error(e); } });
  }
  try { const saved = localStorage.getItem("computing-theme"); if (saved) document.documentElement.setAttribute("data-theme", saved); } catch (e) {}
  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => {
      if (!document.documentElement.getAttribute("data-theme")) applyTheme(null);
    });
  }

  /* ------------------------------------------------------------ canvas helper */
  /**
   * HiDPI 캔버스. 폭은 부모 폭을 따르고 높이는 aspect(높이/폭) 또는 height(px)로 결정.
   * draw(ctx, w, h)는 리사이즈·테마 변경 시 자동 호출된다. 애니메이션이면 직접 redraw() 호출.
   *   const cv = ST.canvas(el, (ctx,w,h)=>{...}, {aspect:0.5, maxHeight: 420});
   *   cv.redraw(); cv.ctx; cv.w; cv.h
   */
  ST.canvas = function (canvas, draw, opts = {}) {
    if (typeof canvas === "string") canvas = document.querySelector(canvas);
    const ctx = canvas.getContext("2d");
    const st = { ctx, w: 0, h: 0, canvas, dpr: 1 };
    function resize() {
      const parent = canvas.parentElement;
      const w = Math.max(200, Math.floor(opts.width || parent.clientWidth || 600));
      let h = opts.height || Math.round(w * (opts.aspect || 0.5));
      if (opts.minHeight) h = Math.max(h, opts.minHeight);
      if (opts.maxHeight) h = Math.min(h, opts.maxHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      st.w = w; st.h = h; st.dpr = dpr;
      st.redraw();
    }
    st.redraw = function () {
      if (!st.w) return;
      ctx.save();
      ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
      if (!opts.noClear) {
        ctx.clearRect(0, 0, st.w, st.h);
        ctx.fillStyle = ST.color("canvas-bg");
        ctx.fillRect(0, 0, st.w, st.h);
      }
      try { draw && draw(ctx, st.w, st.h); } finally { ctx.restore(); }
    };
    st.resize = resize;
    if (window.ResizeObserver) {
      let lastW = -1;
      new ResizeObserver(() => { const w = canvas.parentElement.clientWidth; if (w !== lastW) { lastW = w; resize(); } }).observe(canvas.parentElement);
    } else window.addEventListener("resize", resize);
    ST.onTheme(() => st.redraw());
    resize();
    return st;
  };

  /**
   * 화면에 보일 때만 도는 애니메이션 루프. fn(dt초, t초)
   *   const loop = ST.loop(el, (dt,t)=>{...}); loop.stop(); loop.start();
   */
  ST.loop = function (el, fn) {
    let raf = 0, last = 0, t = 0, visible = true, running = true;
    function frame(ts) {
      raf = 0;
      if (!running || !visible) return;
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
      last = ts; t += dt;
      fn(dt, t);
      raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && running && visible) { last = 0; raf = requestAnimationFrame(frame); } }
    if (window.IntersectionObserver && el) {
      new IntersectionObserver((es) => { visible = es[0].isIntersecting; kick(); }).observe(el);
    }
    kick();
    return {
      start() { running = true; kick(); },
      stop() { running = false; },
      get running() { return running; },
      toggle() { running ? (running = false) : ((running = true), kick()); return running; },
    };
  };

  /* ------------------------------------------------------------ chart helper */
  /**
   * 간단한 선 그래프. box = {x,y,w,h}(생략 시 캔버스 전체에 여백 자동)
   * opts: { x:[min,max], y:[min,max], logX, logY, xLabel, yLabel, xTicks, yTicks,
   *         xFmt, yFmt, series:[{data:[[x,y],...], color, width, dash, fill, label}],
   *         vlines:[{x,color,label,dash}], hlines:[{y,color,label,dash}], points:[{x,y,color,r,label}],
   *         bands:[{x0,x1,color}] }
   * 반환: { X(v)->px, Y(v)->px, box }
   */
  ST.chart = function (ctx, box, opts) {
    const P = ST.palette();
    const dpr = (ctx.getTransform && ctx.getTransform().a) || 1;
    const W = ctx.canvas.width / dpr, H = ctx.canvas.height / dpr;
    if (!box) box = { x: 58, y: 16, w: W - 58 - 18, h: H - 16 - 46 };
    const [x0, x1] = opts.x, [y0, y1] = opts.y;
    const lx = (v) => (opts.logX ? Math.log10(v) : v);
    const ly = (v) => (opts.logY ? Math.log10(v) : v);
    const X = (v) => box.x + ((lx(v) - lx(x0)) / (lx(x1) - lx(x0))) * box.w;
    const Y = (v) => box.y + box.h - ((ly(v) - ly(y0)) / (ly(y1) - ly(y0))) * box.h;
    const ticks = (a, b, log, n) => {
      if (log) { const out = []; for (let e = Math.ceil(Math.log10(a) - 1e-9); e <= Math.log10(b) + 1e-9; e++) out.push(Math.pow(10, e)); return out; }
      const span = b - a, raw = span / (n || 5), mag = Math.pow(10, Math.floor(Math.log10(raw)));
      const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= (n || 5) + 0.5) || raw;
      const out = []; for (let v = Math.ceil(a / step - 1e-9) * step; v <= b + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
      return out;
    };
    const defFmt = (v) => (Math.abs(v) >= 1e4 || (Math.abs(v) < 1e-2 && v !== 0) ? v.toExponential(0).replace("e+", "e") : String(Number(v.toPrecision(4))));
    const xFmt = opts.xFmt || defFmt, yFmt = opts.yFmt || defFmt;
    ctx.save();
    ctx.font = "11px " + getComputedStyle(document.body).getPropertyValue("--mono");
    ctx.lineWidth = 1;
    // bands
    (opts.bands || []).forEach((b) => { ctx.fillStyle = b.color; ctx.fillRect(X(b.x0), box.y, X(b.x1) - X(b.x0), box.h); });
    // grid + ticks
    const xt = opts.xTicks || ticks(x0, x1, opts.logX, 6);
    const yt = opts.yTicks || ticks(y0, y1, opts.logY, 5);
    ctx.strokeStyle = P.grid; ctx.fillStyle = P.dim;
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    xt.forEach((v) => { const px = X(v); if (px < box.x - 1 || px > box.x + box.w + 1) return; ctx.beginPath(); ctx.moveTo(px, box.y); ctx.lineTo(px, box.y + box.h); ctx.stroke(); ctx.fillText(xFmt(v), px, box.y + box.h + 6); });
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    yt.forEach((v) => { const py = Y(v); if (py < box.y - 1 || py > box.y + box.h + 1) return; ctx.beginPath(); ctx.moveTo(box.x, py); ctx.lineTo(box.x + box.w, py); ctx.stroke(); ctx.fillText(yFmt(v), box.x - 6, py); });
    ctx.strokeStyle = P.axis;
    ctx.beginPath(); ctx.moveTo(box.x, box.y); ctx.lineTo(box.x, box.y + box.h); ctx.lineTo(box.x + box.w, box.y + box.h); ctx.stroke();
    // labels
    ctx.fillStyle = P.dim; ctx.font = "12px " + getComputedStyle(document.body).getPropertyValue("--font");
    if (opts.xLabel) { ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillText(opts.xLabel, box.x + box.w / 2, box.y + box.h + 40); }
    if (opts.yLabel) { ctx.save(); ctx.translate(14, box.y + box.h / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(opts.yLabel, 0, 0); ctx.restore(); }
    // clip plot area
    ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y - 2, box.w + 2, box.h + 4); ctx.clip();
    (opts.series || []).forEach((s, i) => {
      if (!s.data || !s.data.length) return;
      ctx.strokeStyle = s.color || P.series[i % P.series.length];
      ctx.lineWidth = s.width || 2; ctx.setLineDash(s.dash || []);
      ctx.beginPath();
      let started = false;
      s.data.forEach(([x, y]) => { if (!isFinite(y) || (opts.logY && y <= 0) || (opts.logX && x <= 0)) { started = false; return; } const px = X(x), py = Y(y); started ? ctx.lineTo(px, py) : ctx.moveTo(px, py); started = true; });
      ctx.stroke();
      if (s.fill) {
        ctx.lineTo(X(s.data[s.data.length - 1][0]), Y(opts.logY ? y0 : Math.max(y0, 0)));
        ctx.lineTo(X(s.data[0][0]), Y(opts.logY ? y0 : Math.max(y0, 0)));
        ctx.closePath(); ctx.fillStyle = s.fill; ctx.fill();
      }
      ctx.setLineDash([]);
    });
    (opts.vlines || []).forEach((l) => { ctx.strokeStyle = l.color || P.faint; ctx.setLineDash(l.dash || [4, 4]); ctx.lineWidth = l.width || 1.2; ctx.beginPath(); ctx.moveTo(X(l.x), box.y); ctx.lineTo(X(l.x), box.y + box.h); ctx.stroke(); ctx.setLineDash([]); if (l.label) { ctx.fillStyle = l.color || P.dim; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillText(l.label, X(l.x) + 4, box.y + 4); } });
    (opts.hlines || []).forEach((l) => { ctx.strokeStyle = l.color || P.faint; ctx.setLineDash(l.dash || [4, 4]); ctx.lineWidth = l.width || 1.2; ctx.beginPath(); ctx.moveTo(box.x, Y(l.y)); ctx.lineTo(box.x + box.w, Y(l.y)); ctx.stroke(); ctx.setLineDash([]); if (l.label) { ctx.fillStyle = l.color || P.dim; ctx.textAlign = "right"; ctx.textBaseline = "bottom"; ctx.fillText(l.label, box.x + box.w - 4, Y(l.y) - 3); } });
    (opts.points || []).forEach((p) => { ctx.fillStyle = p.color || P.accent; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), p.r || 4, 0, Math.PI * 2); ctx.fill(); if (p.label) { ctx.fillStyle = P.text; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText(p.label, X(p.x) + 6, Y(p.y) - 4); } });
    ctx.restore();
    ctx.restore();
    return { X, Y, box };
  };

  /**
   * 히스토그램·막대. ch = ST.chart(...)의 반환값, bars = [[x0, x1, y], ...] (데이터 좌표)
   *   o: { color | (i, bar) => color, alpha, gap(px), base(기준 y, 기본 0) }
   */
  ST.bars = function (ctx, ch, bars, o = {}) {
    const P = ST.palette(), gap = o.gap == null ? 1 : o.gap;
    ctx.save(); ctx.beginPath(); ctx.rect(ch.box.x, ch.box.y - 1, ch.box.w + 1, ch.box.h + 1); ctx.clip();
    ctx.globalAlpha = o.alpha == null ? 0.85 : o.alpha;
    bars.forEach((b, i) => {
      if (!b[2]) return;
      const xa = ch.X(b[0]) + gap / 2, xb = ch.X(b[1]) - gap / 2, y0 = ch.Y(o.base || 0), y1 = ch.Y(b[2]);
      ctx.fillStyle = typeof o.color === "function" ? o.color(i, b) : o.color || P.c1;
      ctx.fillRect(Math.min(xa, xb), Math.min(y0, y1), Math.max(0.6, xb - xa), Math.abs(y1 - y0));
    });
    ctx.restore();
  };
  /** 가로 구간(신뢰구간 등): y 위치에 lo–hi 선과 가운데 점 */
  ST.interval = function (ctx, ch, y, lo, hi, mid, o = {}) {
    const P = ST.palette(), py = ch.Y(y);
    ctx.save(); ctx.strokeStyle = ctx.fillStyle = o.color || P.c1; ctx.lineWidth = o.width || 2;
    ctx.beginPath(); ctx.moveTo(ch.X(lo), py); ctx.lineTo(ch.X(hi), py); ctx.stroke();
    if (o.cap) { ctx.beginPath(); [lo, hi].forEach((v) => { ctx.moveTo(ch.X(v), py - o.cap); ctx.lineTo(ch.X(v), py + o.cap); }); ctx.stroke(); }
    if (mid != null) { ctx.beginPath(); ctx.arc(ch.X(mid), py, o.r || 3, 0, 7); ctx.fill(); }
    ctx.restore();
  };
  /** 캔버스 위 읽기 도구. get(x, y)가 HTML 문자열을 돌려주면 커서 옆에 보여 준다(없으면 숨김). */
  ST.tip = function (canvas, get) {
    if (typeof canvas === "string") canvas = document.querySelector(canvas);
    const box = document.createElement("div"); box.className = "cv-tip"; box.hidden = true;
    canvas.parentElement.appendChild(box);
    const hide = () => { box.hidden = true; };
    const show = (e) => {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, html = get(x, y);
      if (!html) return hide();
      box.innerHTML = html; box.hidden = false;
      const w = box.offsetWidth, h = box.offsetHeight;
      box.style.left = ST.clamp(x + 14 + w > r.width ? x - w - 14 : x + 14, 4, Math.max(4, r.width - w - 4)) + "px";
      box.style.top = ST.clamp(y - h - 10, 4, Math.max(4, r.height - h - 4)) + "px";
    };
    canvas.addEventListener("pointermove", show); canvas.addEventListener("pointerdown", show);
    canvas.addEventListener("pointerleave", hide);
  };
  /**
   * 점 끌기. o: { hit(x, y) → 잡을 대상(없으면 null), move(대상, x, y), end(대상)?, empty(x, y)? 빈 곳을 짧게 눌렀을 때 }
   *   좌표는 캔버스 CSS 픽셀. 대상을 잡았을 때만 터치 스크롤을 막는다.
   */
  ST.drag = function (canvas, o) {
    if (typeof canvas === "string") canvas = document.querySelector(canvas);
    const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let cur = null, start = null;
    canvas.addEventListener("touchstart", (e) => { const t = e.touches[0]; if (t && o.hit(...pos(t)) != null) e.preventDefault(); }, { passive: false });
    canvas.addEventListener("pointerdown", (e) => {
      const p = pos(e), h = o.hit(...p); start = p;
      if (h != null) { cur = { t: h }; try { canvas.setPointerCapture(e.pointerId); } catch (er) {} canvas.style.cursor = "grabbing"; }
    });
    canvas.addEventListener("pointermove", (e) => {
      const p = pos(e);
      if (cur) o.move(cur.t, ...p); else if (e.pointerType === "mouse") canvas.style.cursor = o.hit(...p) != null ? "grab" : o.empty ? "crosshair" : "default";
    });
    const end = (e) => {
      const p = pos(e);
      if (cur) { if (o.end) o.end(cur.t); } else if (start && o.empty && Math.hypot(p[0] - start[0], p[1] - start[1]) < 6) o.empty(...p);
      cur = start = null;
    };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", () => { cur = start = null; });
  };

  /* ------------------------------------------------------------ controls */
  /**
   * range 입력 바인딩. output은 id+"-out" 요소 또는 <output for=id>.
   *   const get = ST.range('wl', v => v+' nm', v => redraw());  get() → 현재 값(Number)
   */
  ST.range = function (id, fmt, onInput) {
    const el = typeof id === "string" ? document.getElementById(id) : id;
    const out = document.getElementById(el.id + "-out") || document.querySelector(`output[for="${el.id}"]`);
    const update = (fire) => {
      const v = Number(el.value);
      const pct = ((v - Number(el.min || 0)) / (Number(el.max || 100) - Number(el.min || 0))) * 100;
      el.style.setProperty("--fill", pct + "%");
      if (out) out.textContent = fmt ? fmt(v) : String(v);
      if (fire && onInput) onInput(v);
    };
    el.addEventListener("input", () => update(true));
    update(false);
    const get = () => Number(el.value);
    get.set = (v) => { el.value = v; update(true); };
    get.el = el;
    return get;
  };
  /**
   * 세그먼트 버튼: <div class="seg" id="mode"><button data-value="a" class="on">A</button>...</div>
   *   const mode = ST.seg('mode', v => redraw());  mode() → 현재 값
   */
  ST.seg = function (id, onChange) {
    const el = typeof id === "string" ? document.getElementById(id) : id;
    const btns = [...el.querySelectorAll("button")];
    let cur = (btns.find((b) => b.classList.contains("on")) || btns[0]).dataset.value;
    const set = (v, fire = true) => {
      cur = v;
      btns.forEach((b) => { const on = b.dataset.value === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      if (fire && onChange) onChange(v);
    };
    btns.forEach((b) => b.addEventListener("click", () => set(b.dataset.value)));
    set(cur, false);
    const get = () => cur;
    get.set = set;
    return get;
  };
  /**
   * 단계 재생기. 정해진 수의 단계(0..total)를 처음·뒤로·한 단계·자동 재생으로 오간다.
   *   HTML: <div class="stepper" id="xx-step"></div>  (보통 .sim-controls 안에 둔다)
   *   const sp = ST.stepper("xx-step", { total: () => ops.length, onStep: (k) => { …k단계의 상태를 그린다… }, speed: 6 });
   *   sp.k() 지금 단계 · sp.set(k) · sp.reset() 처음으로 돌아가 멈춤 · sp.refresh() total이 바뀐 뒤 막대 갱신(k가 넘치면 줄인다)
   *   sp.play() · sp.pause() · sp.playing()
   *   speed는 초당 단계 수의 기본값(속도 슬라이더로 0.5배~16배). 자동 재생은 화면에 보일 때만 돌고, prefers-reduced-motion이면 스스로 시작하지 않는다.
   *   opts.autoplay true면 페이지를 열 때 자동 재생을 시작한다(줄임 동작 설정이면 무시). opts.labels로 버튼 글자를 바꿀 수 있다.
   *   만들 때 onStep(0)을 한 번 부른다.
   */
  ST.stepper = function (id, opts) {
    const host = typeof id === "string" ? document.getElementById(id) : id;
    const L = Object.assign({ first: "⏮ 처음", prev: "◀ 뒤로", next: "한 단계 ▶", play: "▶ 자동 재생", pause: "❚❚ 멈춤" }, opts.labels || {});
    host.classList.add("stepper");
    host.innerHTML = `<div class="btn-row"><button class="btn" data-a="first">${L.first}</button><button class="btn" data-a="prev">${L.prev}</button><button class="btn" data-a="next">${L.next}</button><button class="btn primary" data-a="play">${L.play}</button></div>
      <label class="st-speed"><span>속도</span><input type="range" min="0" max="10" value="5" aria-label="재생 속도"></label>
      <div class="st-track"><input type="range" min="0" max="1" value="0" aria-label="단계"><span class="st-count mono"></span></div>`;
    const btn = (a) => host.querySelector(`[data-a="${a}"]`), [speedEl, track] = host.querySelectorAll('input[type="range"]'), count = host.querySelector(".st-count");
    let k = 0, acc = 0, playing = false;
    const total = () => Math.max(0, Math.floor(opts.total() || 0));
    const sync = () => {
      const T = total(); track.max = String(Math.max(1, T)); track.value = String(k); track.style.setProperty("--fill", (T ? (k / T) * 100 : 0) + "%");
      count.textContent = `${k} / ${T}`; btn("prev").disabled = btn("first").disabled = k === 0; btn("next").disabled = k >= T;
      btn("play").textContent = playing ? L.pause : L.play;
    };
    const go = (v) => { k = Math.max(0, Math.min(total(), Math.round(v))); sync(); opts.onStep(k); };
    const rate = () => (opts.speed || 6) * Math.pow(2, (Number(speedEl.value) - 5) * 0.8);
    const loop = ST.loop(host.closest(".sim") || host, (dt) => {
      if (!playing) return;
      acc += dt * rate();
      if (acc >= 1) { const n = Math.floor(acc); acc -= n; if (k >= total()) { playing = false; sync(); return; } go(k + n); if (k >= total()) { playing = false; sync(); } }
    });
    const play = () => { if (k >= total()) go(0); playing = true; acc = 0; loop.start(); sync(); };
    const pause = () => { playing = false; sync(); };
    btn("first").onclick = () => { pause(); go(0); };
    btn("prev").onclick = () => { pause(); go(k - 1); };
    btn("next").onclick = () => { pause(); go(k + 1); };
    btn("play").onclick = () => (playing ? pause() : play());
    track.addEventListener("input", () => { const v = Number(track.value); pause(); go(v); });
    speedEl.addEventListener("input", () => speedEl.style.setProperty("--fill", Number(speedEl.value) * 10 + "%"));
    speedEl.style.setProperty("--fill", "50%");
    const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    go(0);
    if (opts.autoplay && !still) play();
    return { k: () => k, set: go, reset() { pause(); go(0); }, refresh() { go(Math.min(k, total())); }, play, pause, playing: () => playing };
  };
  /** 통계 표시: ST.stat('snr', '32.1 dB') → id 요소의 textContent 설정(HTML 허용) */
  ST.stat = function (id, html) { const el = document.getElementById(id); if (el) el.innerHTML = html; };


  /* ------------------------------------------------------------ 학습 진도 (브라우저에만 저장) */
  const PKEY = "database-progress-v1";
  ST.progress = {
    load() { try { return JSON.parse(localStorage.getItem(PKEY)) || { ch: {} }; } catch (e) { return { ch: {} }; } },
    save(d) { try { localStorage.setItem(PKEY, JSON.stringify(d)); } catch (e) {} },
    get(slug) { return this.load().ch[slug] || null; },
    update(slug, fn) { const d = this.load(); d.ch = d.ch || {}; const c = (d.ch[slug] = d.ch[slug] || { pct: 0 }); fn(c, d); this.save(d); return c; },
    last() { return this.load().last || null; },
    reset() { try { localStorage.removeItem(PKEY); } catch (e) {} },
    doneCount() { const ch = this.load().ch || {}; return CHAPTERS.filter((c) => ch[c.slug] && ch[c.slug].done).length; },
  };
  /* ------------------------------------------------------------ layout build */
  const LOGO = `<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="dbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0c8599"/><stop offset="1" stop-color="#5f3dc4"/></linearGradient></defs><rect x="2" y="2" width="28" height="28" rx="8" fill="url(#dbg)"/><g fill="none" stroke="#fff" stroke-width="1.8"><ellipse cx="16" cy="9.5" rx="7" ry="2.6"/><path d="M9 9.5v13c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-13"/><path d="M9 14.3c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6M9 18.8c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6" opacity=".75"/></g></svg>`;
  const ICON_MENU = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>`;
  const ICON_MOON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>`;
  const ICON_SUN = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`;

  function build() {
    const body = document.body;
    const root = body.dataset.root != null ? body.dataset.root : body.dataset.chapter ? "../" : "";
    const curSlug = body.dataset.chapter || "";
    const href = (slug) => (slug ? `${root}chapters/${slug}.html` : `${root}index.html`);
    const feedbackUrl = "https://books.euiyun.com/feedback.html?book=databasebook&page=" + encodeURIComponent(location.href);

    // top bar
    const bar = document.createElement("header");
    bar.className = "sb-topbar";
    bar.innerHTML = `
      <button class="sb-btn icon" id="sb-menu" aria-label="챕터 목록">${ICON_MENU}</button>
      <a class="sb-logo" href="${href("")}">${LOGO}<span>DatabaseBook <small>데이터베이스 교과서</small></span></a>
      <span class="spacer"></span>
      <a class="sb-btn series-link" href="https://books.euiyun.com/" aria-label="전체 책 보기" title="전체 책 보기"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5h6v14H4zM10 5.5h6v14h-6zM17 7l3-1 2 13-3 1z"/></svg><span>전체 책</span></a>
      <button class="sb-btn icon" id="sb-theme" aria-label="테마 전환"></button>
      <div class="sb-progress" id="sb-progress"></div>`;
    const feedbackButton = document.createElement("a");
    feedbackButton.className = bar.className.replace("-topbar", "-btn") + " icon feedback-button";
    feedbackButton.href = feedbackUrl;
    feedbackButton.target = "_blank";
    feedbackButton.rel = "noopener";
    feedbackButton.setAttribute("aria-label", "독자 의견 보내기");
    feedbackButton.title = "독자 의견 보내기";
    feedbackButton.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2z"/><path d="M8 9h8M8 13h5"/></svg>';
    bar.querySelector("[id$='-theme']").before(feedbackButton);
    body.prepend(bar);

    // Search chapter metadata immediately; load section and visual titles on demand.
    const progressBar = bar.querySelector("[id$='-progress']");
    const spacer = bar.querySelector(".spacer");
    const leftNav = document.createElement("div");
    leftNav.className = "book-nav-left";
    leftNav.append(bar.querySelector("[id$='-menu']"), bar.querySelector("a[class$='-logo']"));
    const rightNav = document.createElement("div");
    rightNav.className = "book-nav-right";
    [...bar.children].filter((el) => el !== spacer && el !== progressBar).forEach((el) => rightNav.appendChild(el));
    spacer.remove();
    const search = document.createElement("div");
    search.className = "book-search";
    search.innerHTML = '<svg class="book-search-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><input type="search" aria-label="이 책의 챕터, 섹션, 시뮬레이터, 그림 검색" placeholder="이 책 검색" autocomplete="off"><div class="book-search-results" aria-live="polite"></div>';
    bar.prepend(leftNav);
    bar.insertBefore(search, progressBar);
    bar.insertBefore(rightNav, progressBar);
    const searchInput = search.querySelector("input");
    const searchResults = search.querySelector(".book-search-results");
    const closeSearch = () => { search.classList.remove("open"); searchResults.replaceChildren(); };
    let detailEntries = [];
    let detailsLoaded = false;
    let detailPromise;
    function loadDetails() {
      if (detailPromise) return detailPromise;
      detailPromise = Promise.all(CHAPTERS.map(async (chapter) => {
        try {
          const response = await fetch(href(chapter.slug));
          if (!response.ok) return [];
          const doc = new DOMParser().parseFromString(await response.text(), "text/html");
          const main = doc.querySelector("main.chapter");
          if (!main) return [];
          const entries = [];
          [...main.querySelectorAll("section > h2")].forEach((heading, i) => {
            entries.push({ type: "섹션", title: heading.textContent.trim(), chapter, hash: heading.parentElement.id || `s${i + 1}` });
          });
          [...main.querySelectorAll(".sim")].filter((sim) => sim.querySelector(".sim-head h3")).forEach((sim, i) => {
            entries.push({ type: "시뮬레이터", title: sim.querySelector(".sim-head h3").textContent.trim(), chapter, hash: sim.id || `search-sim-${i + 1}` });
          });
          [...main.querySelectorAll("figure")].filter((figure) => figure.querySelector("figcaption")).forEach((figure, i) => {
            const caption = figure.querySelector("figcaption").textContent.replace(/\s+/g, " ").trim();
            entries.push({ type: "그림", title: caption.slice(0, 140), chapter, hash: figure.id || `search-fig-${i + 1}` });
          });
          return entries;
        } catch (error) { return []; }
      })).then((parts) => { detailEntries = parts.flat(); detailsLoaded = true; renderSearch(); });
      return detailPromise;
    }
    function renderSearch() {
      const words = searchInput.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
      searchResults.replaceChildren();
      if (!words.length) { closeSearch(); return; }
      const includesWords = (value) => words.every((word) => value.toLocaleLowerCase().includes(word));
      const chapterMatches = CHAPTERS.filter((c) => includesWords([c.num, c.title, c.desc, ...(c.tags || [])].join(" ")))
        .map((c) => ({ type: "챕터", title: c.title, chapter: c, hash: "" }));
      const detailMatches = detailEntries.filter((entry) => includesWords(entry.title));
      const matches = [
        ...chapterMatches.slice(0, 4),
        ...detailMatches.filter((entry) => entry.type === "섹션").slice(0, 5),
        ...detailMatches.filter((entry) => entry.type === "시뮬레이터").slice(0, 4),
        ...detailMatches.filter((entry) => entry.type === "그림").slice(0, 4),
      ];
      matches.forEach((entry) => {
        const link = document.createElement("a");
        link.href = href(entry.chapter.slug) + (entry.hash ? `#${entry.hash}` : "");
        const title = document.createElement("strong");
        title.textContent = entry.title;
        const context = document.createElement("small");
        context.textContent = `${entry.chapter.num} · ${entry.chapter.title} · ${entry.type}`;
        link.append(title, context);
        searchResults.appendChild(link);
      });
      if (chapterMatches.length + detailMatches.length > matches.length) {
        const more = document.createElement("p");
        more.textContent = `상위 ${matches.length}개 표시 · 검색어를 더 구체적으로 입력해 보세요`;
        searchResults.appendChild(more);
      }
      if (detailPromise && !detailsLoaded) {
        const status = document.createElement("p");
        status.textContent = "섹션·시뮬레이터·그림 목록을 불러오는 중…";
        searchResults.appendChild(status);
      } else if (!matches.length) {
        const empty = document.createElement("p");
        empty.textContent = "검색 결과가 없습니다";
        searchResults.appendChild(empty);
      }
      search.classList.add("open");
    }
    searchInput.addEventListener("input", () => { if (searchInput.value.trim()) loadDetails(); renderSearch(); });
    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { closeSearch(); searchInput.blur(); }
      else if (e.key === "ArrowDown") { const first = searchResults.querySelector("a"); if (first) { e.preventDefault(); first.focus(); } }
      else if (e.key === "Enter") { const first = searchResults.querySelector("a"); if (first) { e.preventDefault(); first.click(); } }
    });
    searchResults.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { closeSearch(); searchInput.focus(); }
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const links = [...searchResults.querySelectorAll("a")];
        const next = links.indexOf(document.activeElement) + (e.key === "ArrowDown" ? 1 : -1);
        e.preventDefault();
        (links[next] || searchInput).focus();
      }
    });
    document.addEventListener("pointerdown", (e) => { if (!search.contains(e.target)) closeSearch(); });


    // drawer
    const drawer = document.createElement("nav");
    drawer.className = "sb-drawer";
    let lastPart = "";
    drawer.innerHTML = `<h4>Chapters</h4><ul class="sb-chlist">
      <li><a href="${href("")}" class="${curSlug ? "" : "active"}"><span class="num">00</span><span>홈 · 로드맵</span></a></li>
      ${CHAPTERS.map((c) => { const head = c.part !== lastPart ? `<li class="part">${c.part}</li>` : ""; lastPart = c.part; return head + `<li><a href="${href(c.slug)}" data-slug="${c.slug}" class="${c.slug === curSlug ? "active" : ""}"><span class="num">${c.num}</span><span class="t">${c.title}</span><i class="sb-st"></i></a></li>`; }).join("")}
    </ul>`;
    const backdrop = document.createElement("div");
    backdrop.className = "sb-drawer-backdrop";
    body.append(backdrop, drawer);
    const toggleDrawer = (o) => body.classList.toggle("drawer-open", o);
    bar.querySelector("#sb-menu").addEventListener("click", () => toggleDrawer(true));
    backdrop.addEventListener("click", () => toggleDrawer(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") toggleDrawer(false); });

    // theme toggle
    const tbtn = bar.querySelector("#sb-theme");
    const setIcon = () => (tbtn.innerHTML = ST.isDark() ? ICON_SUN : ICON_MOON);
    setIcon();
    tbtn.addEventListener("click", () => {
      const next = ST.isDark() ? "light" : "dark";
      try { localStorage.setItem("computing-theme", next); } catch (e) {}
      applyTheme(next); setIcon();
    });

    // progress
    const prog = bar.querySelector("#sb-progress");
    const onScroll = () => { const h = document.documentElement.scrollHeight - innerHeight; prog.style.width = (h > 0 ? (scrollY / h) * 100 : 0) + "%"; };
    addEventListener("scroll", onScroll, { passive: true }); onScroll();

    // chapter page extras
    const main = document.querySelector("main.chapter");
    if (main) {
      // Give search results stable anchors even when the source has no id.
      [...main.querySelectorAll(".sim")].filter((sim) => sim.querySelector(".sim-head h3")).forEach((sim, i) => { if (!sim.id) sim.id = `search-sim-${i + 1}`; });
      [...main.querySelectorAll("figure")].filter((figure) => figure.querySelector("figcaption")).forEach((figure, i) => { if (!figure.id) figure.id = `search-fig-${i + 1}`; });
      if (/^#(?:s\d+|search-(?:sim|fig)-)/.test(location.hash)) {
        requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
      }
      // numbered h2 + TOC
      const layout = document.createElement("div");
      layout.className = "sb-layout";
      main.parentNode.insertBefore(layout, main);
      layout.appendChild(main);
      const toc = document.createElement("aside");
      toc.className = "sb-toc";
      const h2s = [...main.querySelectorAll("section > h2")];
      let n = 0;
      toc.innerHTML = "<h4>ON THIS PAGE</h4>" + h2s.map((h, i) => {
        const sec = h.parentElement;
        if (!sec.id) sec.id = "s" + (i + 1);
        const numbered = !sec.classList.contains("keypoints") && !sec.classList.contains("quiz-sec") && !sec.hasAttribute("data-nonum");
        if (numbered && !h.querySelector(".h-num")) { n++; h.insertAdjacentHTML("afterbegin", `<span class="h-num">${String(n).padStart(2, "0")}</span>`); }
        return `<a href="#${sec.id}">${h.textContent.replace(/^\d\d/, "").trim()}</a>`;
      }).join("");
      layout.appendChild(toc);
      const links = [...toc.querySelectorAll("a")];
      if (window.IntersectionObserver && h2s.length) {
        const io = new IntersectionObserver((es) => {
          es.forEach((e) => { if (e.isIntersecting) { links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id)); } });
        }, { rootMargin: "-20% 0px -70% 0px" });
        h2s.forEach((h) => io.observe(h.parentElement));
      }

      // pager
      const idx = CHAPTERS.findIndex((c) => c.slug === curSlug);
      const prev = idx > 0 ? CHAPTERS[idx - 1] : null;
      const next = idx >= 0 && idx < CHAPTERS.length - 1 ? CHAPTERS[idx + 1] : null;
      const pager = document.createElement("nav");
      pager.className = "sb-pager";
      pager.innerHTML =
        (prev ? `<a class="prev" href="${href(prev.slug)}"><small>← 이전 · ${prev.num}</small>${prev.title}</a>` : `<a class="prev" href="${href("")}"><small>← 처음으로</small>홈 · 로드맵</a>`) +
        (next ? `<a class="next" href="${href(next.slug)}"><small>다음 · ${next.num} →</small>${next.title}</a>` : "");
      layout.after(pager);
    }
    const foot = document.createElement("footer");
    foot.className = "sb-foot";
    foot.innerHTML = `DatabaseBook — 인터랙티브 데이터베이스 교과서 · 시뮬레이터는 이해를 돕기 위해 단순화한 모델입니다.
      <br>© 2026 <a href="https://github.com/geniuskey">geniuskey</a> ·
      콘텐츠 <a href="https://creativecommons.org/licenses/by/4.0/deed.ko" rel="license">CC BY 4.0</a> ·
      코드 <a href="https://github.com/geniuskey/computing-books/blob/main/database/LICENSE-MIT">MIT</a> ·
      <a href="https://github.com/geniuskey/computing-books/blob/main/database/LICENSE.md">라이선스 안내</a>`;
    const feedbackLink = document.createElement("a");
    feedbackLink.href = feedbackUrl;
    feedbackLink.target = "_blank";
    feedbackLink.rel = "noopener";
    feedbackLink.textContent = "독자 의견";
    foot.append(" · ", feedbackLink);
    body.appendChild(foot);

    // quiz
    document.querySelectorAll(".quiz-q").forEach((q) => {
      const opts = [...q.querySelectorAll("button.opt")];
      opts.forEach((b) => b.addEventListener("click", () => {
        opts.forEach((o) => { o.disabled = true; if (o.hasAttribute("data-correct")) o.classList.add("right"); });
        if (!b.hasAttribute("data-correct")) b.classList.add("wrong");
        q.classList.add("done");
        q.dispatchEvent(new CustomEvent("answered", { bubbles: true, detail: { correct: b.hasAttribute("data-correct") } }));
      }));
    });


    // 학습 진도: 읽은 비율, 마지막 섹션, 퀴즈 답
    const paintDrawer = () => {
      const ch = ST.progress.load().ch || {};
      drawer.querySelectorAll("a[data-slug]").forEach((a) => {
        const c = ch[a.dataset.slug], st = a.querySelector(".sb-st");
        st.className = "sb-st" + (c && c.done ? " done" : c && c.pct > 2 ? " part" : "");
        st.style.setProperty("--p", (c ? Math.round(c.pct) : 0) + "%");
        st.title = c && c.done ? "다 읽음" : c && c.pct > 2 ? `${Math.round(c.pct)}% 읽음` : "";
      });
    };
    paintDrawer();
    if (main && curSlug) {
      const secs = [...main.querySelectorAll("section[id]")];
      const quizQs = [...main.querySelectorAll(".quiz-q")];
      const saved = ST.progress.get(curSlug);
      // 지난 퀴즈 답 복원
      if (saved && saved.ans) {
        quizQs.forEach((q, qi) => {
          const pick = saved.ans[qi]; if (pick == null) return;
          const opts = [...q.querySelectorAll("button.opt")]; const b = opts[pick]; if (!b) return;
          opts.forEach((o) => { o.disabled = true; if (o.hasAttribute("data-correct")) o.classList.add("right"); });
          if (!b.hasAttribute("data-correct")) b.classList.add("wrong");
          q.classList.add("done");
        });
        const qs = main.querySelector(".quiz-sec .quiz");
        if (qs && Object.keys(saved.ans).length) {
          const bar = document.createElement("div"); bar.className = "quiz-restore";
          bar.innerHTML = `<span>지난번에 푼 답을 불러왔습니다.</span><button class="btn" type="button">다시 풀기</button>`;
          bar.querySelector("button").onclick = () => {
            ST.progress.update(curSlug, (c) => { c.ans = {}; });
            quizQs.forEach((q) => { q.classList.remove("done"); q.querySelectorAll("button.opt").forEach((o) => { o.disabled = false; o.classList.remove("right", "wrong"); }); });
            bar.remove();
          };
          qs.before(bar);
        }
      }
      quizQs.forEach((q, qi) => {
        const opts = [...q.querySelectorAll("button.opt")];
        opts.forEach((b, bi) => b.addEventListener("click", () => ST.progress.update(curSlug, (c) => { c.ans = c.ans || {}; c.ans[qi] = bi; })));
      });
      // 읽은 위치 기록
      let tmr = 0;
      const record = () => {
        tmr = 0;
        const h = document.documentElement.scrollHeight - innerHeight;
        const pct = h > 0 ? Math.min(100, (scrollY / h) * 100) : 100;
        let sec = null; for (const s of secs) { if (s.getBoundingClientRect().top < innerHeight * 0.35) sec = s.id; }
        ST.progress.update(curSlug, (c, d) => {
          c.pct = Math.max(c.pct || 0, pct); c.t = Date.now();
          if (sec) c.sec = sec;
          if (c.pct >= 92) c.done = true;
          d.last = { slug: curSlug, sec: c.sec || null, t: c.t };
        });
        paintDrawer();
      };
      addEventListener("scroll", () => { if (!tmr) tmr = setTimeout(record, 600); }, { passive: true });
      setTimeout(record, 1500);
      // 이어 읽기 안내
      if (saved && saved.sec && !location.hash && !saved.done && secs.length && saved.sec !== secs[0].id) {
        const target = document.getElementById(saved.sec);
        if (target) {
          const h = target.querySelector("h2");
          const toast = document.createElement("div"); toast.className = "sb-resume";
          toast.innerHTML = `<span>지난번에 <b>${(h ? h.textContent.replace(/^\d\d/, "") : "").trim()}</b>까지 읽었어요.</span><button class="btn primary" type="button">이어 읽기</button><button class="x" type="button" aria-label="닫기">×</button>`;
          const close = () => { toast.classList.remove("show"); setTimeout(() => toast.remove(), 300); };
          toast.querySelector(".primary").onclick = () => { target.scrollIntoView({ behavior: "smooth" }); close(); };
          toast.querySelector(".x").onclick = close;
          body.appendChild(toast); requestAnimationFrame(() => toast.classList.add("show"));
          setTimeout(close, 12000);
        }
      }
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();

// Simulator deep links: add a shareable # link to each simulator heading.
(function () {
  function addSimulatorLinks() {
    document.querySelectorAll(".sim[id] > .sim-head").forEach((head) => {
      if (head.querySelector(".sim-link")) return;
      const link = document.createElement("a");
      link.className = "sim-link";
      link.href = "#" + head.parentElement.id;
      link.textContent = "#";
      link.title = "이 시뮬레이터로 가는 링크";
      link.setAttribute("aria-label", "이 시뮬레이터로 가는 링크");
      head.appendChild(link);
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", addSimulatorLinks, { once: true });
  } else {
    addSimulatorLinks();
  }
})();

// Series glossary tooltips (same runtime across independently deployed books).
(function () {
  const base = new URL(".", document.currentScript.src);
  window.BOOK_GLOSSARY_CONFIG = { dataUrl: new URL("terms.js", base).href, aliases: "DB_TERM_ALIAS" };
  const script = document.createElement("script");
  script.src = new URL("glossary-tooltips.js", base).href;
  document.head.append(script);
})();
