/* ==========================================================================
   DatabaseBook 계산 — 전역 객체 DB (Node에서는 scripts/lib/db.cjs로 불러온다)
   여러 장의 시뮬레이터와 본문 예제 검사(scripts/*.cjs)가 이 파일 하나를 함께 쓴다.
   DOM을 건드리지 않는 순수 계산만 둔다. js/sql.js가 이 객체에 DB.sql·DB.sample·DB.ra·DB.renderResult를 붙인다.
   모든 무작위는 DB.rng(seed)에서만 나온다. 같은 시드는 항상 같은 결과를 낸다.
   한 장에서만 쓰는 계산은 그 장의 스크립트에 둔다(CONTRIBUTING.md).
   차례: 난수 · 요약 · 표기 | DB.fd 함수 종속(8장) | DB.bptree B+트리(10·11장) | DB.bufferSim 버퍼 풀(9장)
         | DB.cost·DB.joinRun 정렬·조인 비용(13·14장) | DB.sched 스케줄·2PL(15~17장) | DB.hist·DB.est 추정(14장)
         | DB.joinOrder 조인 순서 동적 계획법(14장)
   Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DB = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const S = {};


  /* ------------------------------------------------------------ 난수 */
  /**
   * 시드가 있는 난수 생성기(sfc32, 시드는 splitmix32로 섞는다). AlgoBook의 AL.rng, OSBook의 OS.rng와 같다.
   *   const r = DB.rng(7);  r() → [0,1)
   *   r.n(mu, sd) 정규 · r.exp(mean) 지수 · r.lognormal(mu, s) · r.gamma(shape, scale) · r.beta(a, b) · r.t(df)
   *   r.binom(n, p) 이항 · r.pois(lambda) 포아송 · r.int(k) 0..k-1 · r.bern(p) 0/1
   *   r.shuffle(배열) 새 배열 · r.sample(배열, k) 비복원 · r.boot(배열, k) 복원
   */
  S.rng = function (seed) {
    let h = (seed == null ? 1 : seed) >>> 0;
    const mix = () => { h = (h + 0x9e3779b9) >>> 0; let z = h; z = Math.imul(z ^ (z >>> 16), 0x21f0aaad); z = Math.imul(z ^ (z >>> 15), 0x735a2d97); return (z ^ (z >>> 15)) >>> 0; };
    let a = mix(), b = mix(), c = mix(), d = 1;
    const r = function () {
      const t = (((a + b) >>> 0) + d) >>> 0;
      d = (d + 1) >>> 0; a = b ^ (b >>> 9); b = (c + (c << 3)) >>> 0; c = ((c << 21) | (c >>> 11)) >>> 0; c = (c + t) >>> 0;
      return t / 4294967296;
    };
    for (let i = 0; i < 12; i++) r();
    let spare = null;
    const z = () => {
      if (spare != null) { const v = spare; spare = null; return v; }
      let u, v, s;
      do { u = 2 * r() - 1; v = 2 * r() - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
      const m = Math.sqrt((-2 * Math.log(s)) / s);
      spare = v * m;
      return u * m;
    };
    r.n = (mu = 0, sd = 1) => mu + sd * z();
    r.exp = (mean = 1) => -mean * Math.log(1 - r());
    r.lognormal = (mu = 0, s = 1) => Math.exp(mu + s * z());
    r.int = (k) => Math.floor(r() * k);
    r.bern = (p) => (r() < p ? 1 : 0);
    r.gamma = function (shape, scale = 1) { // Marsaglia–Tsang
      if (shape < 1) return r.gamma(shape + 1, scale) * Math.pow(1 - r(), 1 / shape);
      const dd = shape - 1 / 3, cc = 1 / Math.sqrt(9 * dd);
      for (;;) {
        const x = z(), v = Math.pow(1 + cc * x, 3);
        if (v <= 0) continue;
        if (Math.log(1 - r()) < 0.5 * x * x + dd - dd * v + dd * Math.log(v)) return dd * v * scale;
      }
    };
    r.beta = (p, q) => { const x = r.gamma(p), y = r.gamma(q); return x / (x + y); };
    r.t = (df) => z() / Math.sqrt(r.gamma(df / 2, 2) / df);
    r.pois = function (lambda) {
      let k = 0;
      // 큰 평균은 감마 분포로 나눠 내려간다(Ahrens–Dieter). 근사가 아니라 정확한 표본이다.
      while (lambda > 30) { const m = Math.floor((7 * lambda) / 8), x = r.gamma(m); if (x > lambda) return k + r.binom(m - 1, lambda / x); k += m; lambda -= x; }
      const L = Math.exp(-lambda); let p = r(), n = 0;
      while (p > L) { n++; p *= r(); }
      return k + n;
    };
    r.binom = function (n, p) {
      if (p <= 0 || n <= 0) return 0;
      if (p >= 1) return n;
      if (p > 0.5) return n - r.binom(n, 1 - p);
      let k = 0;
      while (n > 40) { // 순서통계량으로 절반씩 줄이는 정확한 방법
        const i = 1 + Math.floor(n / 2), x = r.beta(i, n + 1 - i);
        if (x >= p) { n = i - 1; p = p / x; } else { k += i; n = n - i; p = (p - x) / (1 - x); }
      }
      for (let i = 0; i < n; i++) if (r() < p) k++;
      return k;
    };
    r.shuffle = function (arr) { const o = arr.slice(); for (let i = o.length - 1; i > 0; i--) { const j = r.int(i + 1), t = o[i]; o[i] = o[j]; o[j] = t; } return o; };
    r.sample = function (arr, k) { const o = arr.slice(); k = Math.min(k, o.length); for (let i = 0; i < k; i++) { const j = i + r.int(o.length - i), t = o[i]; o[i] = o[j]; o[j] = t; } return o.slice(0, k); };
    r.boot = function (arr, k) { const n = k == null ? arr.length : k, o = new Array(n); for (let i = 0; i < n; i++) o[i] = arr[r.int(arr.length)]; return o; };
    return r;
  };

  /* ------------------------------------------------------------ 요약 */
  const asc = (x) => x.slice().sort((p, q) => p - q);
  S.sorted = asc;
  S.range = (n, f) => Array.from({ length: n }, (_, i) => (f ? f(i) : i));
  S.linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  S.sum = (x) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i]; return s; };
  S.mean = (x) => S.sum(x) / x.length;
  S.max = (x) => x.reduce((m, v) => (v > m ? v : m), -Infinity);
  S.min = (x) => x.reduce((m, v) => (v < m ? v : m), Infinity);
  /** 분위수(선형 보간: NumPy 기본값과 같다). p는 0~1. 꼬리 지연 p99는 quantile(x, 0.99) */
  S.quantile = function (x, p) { const s = asc(x), h = (s.length - 1) * p, i = Math.floor(h); return i + 1 < s.length ? s[i] + (h - i) * (s[i + 1] - s[i]) : s[s.length - 1]; };
  S.median = (x) => S.quantile(x, 0.5);
  /** 히스토그램: 구간 [x0, x1) (마지막 구간만 오른쪽 끝 포함). 반환 [{x0, x1, n, density}] */
  S.histogram = function (x, opts = {}) {
    let lo = opts.min == null ? S.min(x) : opts.min, hi = opts.max == null ? S.max(x) : opts.max;
    if (lo === hi) { lo -= 0.5; hi += 0.5; }
    const k = opts.bins || Math.max(1, Math.ceil(Math.log2(x.length) + 1)), w = (hi - lo) / k;
    const out = S.range(k, (i) => ({ x0: lo + i * w, x1: lo + (i + 1) * w, n: 0, density: 0 }));
    x.forEach((v) => { if (v < lo || v > hi) return; out[Math.min(k - 1, Math.floor((v - lo) / w))].n++; });
    out.forEach((b) => { b.density = b.n / (x.length * w); });
    return out;
  };

  /* ------------------------------------------------------------ 표기와 수 */
  S.log2 = (x) => Math.log(x) / Math.LN2;
  const SUP = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
  /** 위첨자: DB.sup(12) → "¹²" */
  S.sup = (n) => String(n).split("").map((c) => SUP[c] || c).join("");
  /**
   * 아주 큰 수를 읽기 쉽게: DB.big(1234) → "1,234", DB.big(3.2e15) → "3.2×10¹⁵". 1e9 미만은 쉼표, 그 이상은 지수.
   * Infinity는 "∞", NaN은 "—".
   */
  S.big = function (x, digits = 2) {
    if (x === Infinity) return "∞";
    if (!isFinite(x)) return "—";
    const a = Math.abs(x);
    if (a < 1e9) return Math.round(x).toLocaleString("en-US");
    const e = Math.floor(Math.log10(a)), m = x / Math.pow(10, e);
    return Number(m.toFixed(digits - 1)) + "×10" + S.sup(e);
  };
  /** 초 → 읽기 쉬운 시간: DB.dur(0.0000034) → "3.4 µs", DB.dur(7200) → "2시간", DB.dur(3e9) → "95년" */
  S.dur = function (sec, digits = 3) {
    if (!isFinite(sec)) return "∞";
    const a = Math.abs(sec), f = (v, u) => Number(v.toPrecision(digits)).toLocaleString("en-US") + u;
    if (a === 0) return "0";
    if (a < 1e-6) return f(sec * 1e9, " ns");
    if (a < 1e-3) return f(sec * 1e6, " µs");
    if (a < 1) return f(sec * 1e3, " ms");
    if (a < 60) return f(sec, "초");
    if (a < 3600) return f(sec / 60, "분");
    if (a < 86400) return f(sec / 3600, "시간");
    if (a < 86400 * 365.25) return f(sec / 86400, "일");
    const y = sec / (86400 * 365.25);
    return y < 1e9 ? f(y, "년") : S.big(y) + "년";
  };

  /**
   * 바이트 수 → 읽기 쉬운 크기. 이진 단위(1 KB = 1024 B, 1 MB = 1024 KB …)를 쓴다.
   *   DB.bytes(8192) → "8 KB", DB.bytes(1.5 * 2 ** 30) → "1.5 GB", DB.bytes(512) → "512 B"
   * 소수 자리: 10 미만 둘째 자리, 100 미만 첫째 자리, 그 이상 정수(끝의 0은 지운다). 수가 아니면 "—".
   */
  S.bytes = function (n) {
    if (!Number.isFinite(n)) return "—";
    const U = ["B", "KB", "MB", "GB", "TB", "PB", "EB"];
    let v = Math.abs(n), u = 0;
    while (v >= 1024 && u < U.length - 1) { v /= 1024; u++; }
    const d = u === 0 || v >= 100 ? 0 : v >= 10 ? 1 : 2;
    return (n < 0 ? "-" : "") + Number(v.toFixed(d)).toLocaleString("en-US") + " " + U[u];
  };
  /** 올림 나눗셈 ⌈a/b⌉. b ≤ 0이거나 수가 아니면 0 */
  S.ceilDiv = (a, b) => (b > 0 && Number.isFinite(a) && Number.isFinite(b) ? Math.ceil(a / b) : 0);

  /* 내부 도구 */
  const isArr = Array.isArray;
  const cmpStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const uniq = (xs) => { const s = new Set(), o = []; for (const x of xs) if (!s.has(x)) { s.add(x); o.push(x); } return o; };
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const popc = (m) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
  const bitsOf = (m) => { const o = []; for (let b = 1; m; b <<= 1) if (m & b) { o.push(b); m &= ~b; } return o; };
  /** 0..n-1에서 k개를 고르는 조합을 사전순으로 fn(선택 배열)에 넘긴다 */
  function combos(n, k, fn) {
    const sel = [];
    const go = (start) => {
      if (sel.length === k) { fn(sel); return; }
      for (let i = start; i <= n - (k - sel.length); i++) { sel.push(i); go(i + 1); sel.pop(); }
    };
    go(0);
  }
  /** 크기 오름차순, 같은 크기는 값 오름차순으로 정렬한 1..2^k−1의 부분집합 마스크 */
  const subsetsBySize = (k) => S.range((1 << k) - 1, (i) => i + 1).sort((a, b) => popc(a) - popc(b) || a - b);
  /** 방향 그래프에서 사이클 하나 찾기: [a, b, …, a] 또는 null. 노드·이웃은 작은 것부터 본다 */
  function findCycle(nodes, edges) {
    const adj = new Map(nodes.map((v) => [v, []]));
    edges.forEach(([a, b]) => { if (!adj.has(a)) adj.set(a, []); if (!adj.has(b)) adj.set(b, []); adj.get(a).push(b); });
    const keys = [...adj.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    adj.forEach((l) => l.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
    const color = new Map(), stack = [];
    let found = null;
    const dfs = (v) => {
      color.set(v, 1); stack.push(v);
      for (const w of adj.get(v)) {
        if (found) return;
        if (color.get(w) === 1) { found = stack.slice(stack.indexOf(w)).concat([w]); return; }
        if (!color.get(w)) dfs(w);
      }
      stack.pop(); color.set(v, 2);
    };
    for (const v of keys) { if (found) break; if (!color.get(v)) dfs(v); }
    return found;
  }

  /* ==========================================================================
     함수 종속(8장) — DB.fd
     속성 집합: "ABC"(영문 한 글자씩) · "emp_id, dept"(쉼표·공백으로 가른 이름) · ["emp_id","dept"](배열) 모두 받는다.
       문자열 규칙: 쉼표나 공백이 있으면 이름 목록, 영문자만 있으면 한 글자씩, 그 밖(밑줄·숫자·한글이 섞인 한 낱말)은 이름 하나.
     함수 종속 목록: [[lhs, rhs], …](각 쪽은 위의 속성 집합) · [{lhs, rhs}, …] · 글자("A→B, BC->D")는 DB.fd.parse로 읽는다.
     결과의 속성 집합은 항상 이름 배열이고, 속성 순서(전체 순서)를 따른다:
       전체 속성(allAttrs)을 받는 함수는 그 순서, 받지 않는 함수(closure 등)는 이름의 사전순.
     결과의 함수 종속은 [lhs 배열, rhs 배열] 쌍이다. 글자로 보이려면 DB.fd.str(속성)·DB.fd.fmt(종속 목록).
     내부는 비트마스크라 속성은 30개까지. 후보 키·사영·BCNF 분해는 부분집합을 전수로 보므로 속성 10~12개 정도까지 쓴다.
     ========================================================================== */
  const FD = {};
  const ARROW = /\s*(?:→|->|⟶|=>|⇒)\s*/;
  const lettersOnly = (s) => /^[A-Za-z]+$/.test(s);
  function attrList(x) {
    if (x == null) return [];
    if (x instanceof Set) x = [...x];
    if (isArr(x)) return uniq(x.map((a) => String(a).trim()).filter(Boolean));
    const s = String(x).trim();
    if (!s) return [];
    if (/[\s,]/.test(s)) return uniq(s.split(/[\s,]+/).filter(Boolean));
    if (lettersOnly(s)) return uniq(s.split(""));
    return [s];
  }
  function fdList(fds) {
    if (fds == null) return [];
    if (typeof fds === "string") return FD.parse(fds);
    return fds.map((f) => (isArr(f) ? [attrList(f[0]), attrList(f[1])] : [attrList(f.lhs), attrList(f.rhs)]));
  }
  /** 속성 이름 ↔ 비트. all이 있으면 그 순서가 먼저, 나머지 이름은 사전순 */
  function mk(F, all, extras = []) {
    const names = [], idx = new Map();
    const add = (a) => { if (!idx.has(a)) { idx.set(a, names.length); names.push(a); } };
    if (all) all.forEach(add);
    const rest = new Set();
    F.forEach(([l, r]) => { l.forEach((a) => rest.add(a)); r.forEach((a) => rest.add(a)); });
    extras.forEach((list) => list.forEach((a) => rest.add(a)));
    [...rest].filter((a) => !idx.has(a)).sort(cmpStr).forEach(add);
    if (names.length > 30) throw new Error("속성이 30개를 넘으면 계산하지 않는다");
    const m = (list) => list.reduce((s, a) => s | (1 << idx.get(a)), 0);
    const un = (mask) => names.filter((_, i) => mask & (1 << i));
    return { names, idx, m, un, F, Fm: F.map(([l, r]) => [m(l), m(r)]) };
  }
  function clo(X, Fm) {
    let c = X, changed = true;
    while (changed) { changed = false; for (const [l, r] of Fm) if ((l & c) === l && r & ~c) { c |= r; changed = true; } }
    return c;
  }
  /** 사전순(전체 순서의 비트 위치 기준)으로 비교 */
  const maskOrder = (a, b) => { if (popc(a) !== popc(b)) return popc(a) - popc(b); const x = bitsOf(a), y = bitsOf(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
  function keysMask(c, R) {
    let lhsU = 0, rhsU = 0;
    c.Fm.forEach(([l, r]) => { lhsU |= l; rhsU |= r & ~l; });
    const core = R & ~rhsU, mid = bitsOf(R & rhsU & lhsU), keys = [];
    for (let k = 0; k <= mid.length; k++) {
      combos(mid.length, k, (sel) => {
        let X = core;
        for (const j of sel) X |= mid[j];
        if (keys.some((K) => (K & X) === K)) return;
        if ((clo(X, c.Fm) & R) === R) keys.push(X);
      });
    }
    return keys.sort(maskOrder);
  }
  /** 마스크 단위 최소 커버(오른쪽 한 속성 → 왼쪽의 군더더기 속성 → 남는 종속 순서) */
  function coverMask(c, steps) {
    const G = [], same = (a, b) => a[0] === b[0] && a[1] === b[1];
    c.Fm.forEach(([l, r], i) => {
      const parts = bitsOf(r & ~l);
      if (steps && (parts.length !== 1 || r & l)) steps.push({ kind: "split", fd: c.F[i], into: parts.map((b) => [c.un(l), c.un(b)]) });
      parts.forEach((b) => { if (!G.some((g) => same(g, [l, b]))) G.push([l, b]); });
    });
    for (const g of G) {
      for (const a of bitsOf(g[0])) {
        if (popc(g[0]) < 2) break;
        const l2 = g[0] & ~a;
        if (clo(l2, G) & g[1]) { if (steps) steps.push({ kind: "lhs", fd: [c.un(g[0]), c.un(g[1])], attr: c.un(a)[0], result: [c.un(l2), c.un(g[1])] }); g[0] = l2; }
      }
    }
    for (let i = 0; i < G.length; i++) for (let j = G.length - 1; j > i; j--) if (same(G[i], G[j])) G.splice(j, 1);
    for (let i = 0; i < G.length; ) {
      const H = G.slice(0, i).concat(G.slice(i + 1));
      if ((clo(G[i][0], H) & G[i][1]) === G[i][1]) { if (steps) steps.push({ kind: "redundant", fd: [c.un(G[i][0]), c.un(G[i][1])] }); G.splice(i, 1); } else i++;
    }
    return G;
  }
  /** 전체 속성 밖의 이름이 들어 있는 종속은 전체 속성으로 사영한다 */
  function prepR(all, F) {
    const set = new Set(all);
    return F.every(([l, r]) => l.every((a) => set.has(a)) && r.every((a) => set.has(a))) ? F : FD.projectFDs(all, F);
  }

  /**
   * 글자로 쓴 함수 종속 읽기: DB.fd.parse("A→B, BC->D") → [[["A"],["B"]], [["B","C"],["D"]]]
   * 화살표는 → · -> · => · ⟶ · ⇒. 종속끼리는 줄바꿈 · 세미콜론 · 쉼표로 가른다.
   *   한 줄에 화살표가 여럿이면 가운데 조각을 마지막 쉼표(없으면 마지막 공백)에서 잘라 앞 종속의 오른쪽과 다음 종속의 왼쪽으로 나눈다.
   * 이름 모드: 어느 한쪽에라도 쉼표·공백이 있거나 영문자가 아닌 글자(밑줄·숫자·한글)가 있으면
   *   모든 쪽을 쉼표·공백으로 가른 이름으로 읽는다("emp_id, dept → name; dept → mgr"). 아니면 영문 한 글자씩("BC" = B, C).
   *   opts.names = true/false로 강제할 수 있다. 여러 글자 이름에서 왼쪽이 둘 이상이면 종속을 줄이나 ;로 가른다.
   * 잘못된 글자면 한국어 메시지의 Error를 던진다. 빈 글자 → [].
   */
  FD.parse = function (text, opts = {}) {
    const lines = String(text == null ? "" : text).split(/[\n;]+/).map((s) => s.trim()).filter(Boolean);
    const sides = [];
    const tidy = (s) => s.replace(/^[\s,]+|[\s,]+$/g, "");
    for (const line of lines) {
      const parts = line.split(ARROW);
      if (parts.length < 2) throw new Error(`함수 종속에 화살표(→ 또는 ->)가 없다: "${line}"`);
      const segs = [parts[0]];
      for (let i = 1; i < parts.length - 1; i++) {
        const p = tidy(parts[i]), k = p.lastIndexOf(",");
        let a, b;
        if (k >= 0) { a = p.slice(0, k); b = p.slice(k + 1); }
        else { const mm = p.match(/^(.*\S)\s+(\S+)$/); if (!mm) throw new Error(`종속 사이를 쉼표나 줄바꿈으로 가르세요: "${line}"`); a = mm[1]; b = mm[2]; }
        segs.push(a, b);
      }
      segs.push(parts[parts.length - 1]);
      for (let i = 0; i < segs.length; i += 2) {
        const l = tidy(segs[i]), r = tidy(segs[i + 1]);
        if (!l) throw new Error(`화살표 왼쪽이 비었다: "${line}"`);
        if (!r) throw new Error(`화살표 오른쪽이 비었다: "${line}"`);
        sides.push([l, r]);
      }
    }
    const names = opts.names != null ? !!opts.names : sides.some(([l, r]) => !lettersOnly(l) || !lettersOnly(r));
    const side = (s) => uniq(names ? s.split(/[\s,]+/).filter(Boolean) : s.split(""));
    return sides.map(([l, r]) => [side(l), side(r)]);
  };
  /** 속성 집합 → 글자: 모두 한 글자면 "ACD", 아니면 "emp_id, dept" */
  FD.str = function (attrs) { const a = attrList(attrs); return a.every((x) => x.length === 1) ? a.join("") : a.join(", "); };
  /** 함수 종속 목록 → 글자: "A→B, BC→E" (여러 글자 이름이 있으면 "emp_id → name; dept → mgr"). DB.fd.parse로 다시 읽힌다 */
  FD.fmt = function (fds) {
    const F = fdList(fds), single = F.every(([l, r]) => l.concat(r).every((x) => x.length === 1 && lettersOnly(x)));
    return F.map(([l, r]) => (single ? l.join("") + "→" + r.join("") : l.join(", ") + " → " + r.join(", "))).join(single ? ", " : "; ");
  };
  /** 왼쪽이 같은 종속을 하나로 합친다(처음 나온 순서 유지): [[A,B],[A,C]] → [[A,BC]] */
  FD.combine = function (fds) {
    const out = [], at = new Map();
    for (const [l, r] of fdList(fds)) {
      const k = l.slice().sort(cmpStr).join("\u0000");
      if (at.has(k)) { const g = out[at.get(k)]; g[1] = uniq(g[1].concat(r)); } else { at.set(k, out.length); out.push([l.slice(), r.slice()]); }
    }
    return out;
  };
  /**
   * 속성 폐포 X⁺: DB.fd.closure("AB", fds) → ["A","B","C",…](사전순)
   * opts.trace가 참이면 { closure, steps }를 돌려준다. steps는 종속을 차례로 한 번씩 훑는 기록:
   *   [{ pass(몇 번째 훑기, 1부터), i(종속 번호), fd:[lhs,rhs], applies(lhs ⊆ 지금 집합), added:[새로 더한 속성], result:[지금 집합] }]
   *   한 번 훑는 동안 아무것도 더하지 않으면 멈춘다(마지막 훑기도 기록에 있다).
   */
  FD.closure = function (attrs, fds, opts = {}) {
    const F = fdList(fds), X = attrList(attrs), c = mk(F, null, [X]);
    if (!opts.trace) return c.un(clo(c.m(X), c.Fm));
    let cur = c.m(X), pass = 0, changed = true;
    const steps = [];
    while (changed) {
      changed = false; pass++;
      c.Fm.forEach(([l, r], i) => {
        const applies = (l & cur) === l, add = applies ? r & ~cur : 0;
        if (add) { cur |= add; changed = true; }
        steps.push({ pass, i, fd: c.F[i], applies, added: c.un(add), result: c.un(cur) });
      });
    }
    return { closure: c.un(cur), steps };
  };
  /** 함의: F ⊨ lhs → rhs 인가(rhs ⊆ lhs⁺). → true/false */
  FD.implies = function (fds, lhs, rhs) {
    const F = fdList(fds), L = attrList(lhs), R = attrList(rhs), c = mk(F, null, [L, R]), r = c.m(R);
    return (clo(c.m(L), c.Fm) & r) === r;
  };
  /** 슈퍼키인가: attrs⁺ ⊇ allAttrs. → true/false */
  FD.isSuperkey = function (attrs, allAttrs, fds) {
    const F = fdList(fds), all = attrList(allAttrs), X = attrList(attrs), c = mk(F, all, [X]), R = c.m(all);
    return (clo(c.m(X), c.Fm) & R) === R;
  };
  /**
   * 모든 후보 키(최소 슈퍼키): DB.fd.keys("ABCDE", fds) → [["A","C","D"], …]
   * 크기 오름차순, 같은 크기는 allAttrs 순서의 사전순. 어떤 오른쪽에도 없는 속성은 모든 키에 들어가고,
   * 오른쪽에만 있는 속성은 어떤 키에도 들어가지 않는다는 사실로 줄인 뒤 나머지 부분집합을 작은 것부터 본다.
   */
  FD.keys = function (allAttrs, fds) {
    const all = attrList(allAttrs), c = mk(fdList(fds), all);
    return keysMask(c, c.m(all)).map(c.un);
  };
  /** 주요 속성(어느 후보 키에든 들어가는 속성), allAttrs 순서. → [이름] */
  FD.primeAttrs = function (allAttrs, fds) {
    const all = attrList(allAttrs), c = mk(fdList(fds), all);
    return c.un(keysMask(c, c.m(all)).reduce((s, k) => s | k, 0));
  };
  /**
   * 최소 커버: → { fds: [[lhs,[한 속성]], …], steps }
   * 단계: ① 오른쪽을 한 속성씩 쪼갠다(자명한 부분은 버린다) {kind:"split", fd, into}
   *       ② 종속을 차례로, 왼쪽 속성을 전체 순서대로 보며 빼도 같은 것을 함의하면 뺀다 {kind:"lhs", fd, attr, result}
   *       ③ 차례로 보며 나머지가 함의하는 종속을 지운다 {kind:"redundant", fd}
   * 결과는 순서에 따라 달라질 수 있다(최소 커버는 하나가 아니다). 같은 입력이면 항상 같다.
   */
  FD.minimalCover = function (fds) {
    const c = mk(fdList(fds), null), steps = [];
    const G = coverMask(c, steps);
    return { fds: G.map(([l, r]) => [c.un(l), c.un(r)]), steps };
  };
  /**
   * 사영: 부분 스키마 subAttrs에서 성립하는 종속(F⁺를 subAttrs로 제한한 것)의 최소 커버. → [[lhs,[한 속성]], …]
   * subAttrs의 모든 부분집합 X의 폐포를 구해 X → (X⁺ ∩ sub) − X를 모으고, 왼쪽이 최소인 것만 남긴 뒤 남는 종속을 지운다.
   * opts.combine이면 왼쪽이 같은 것을 합친다. subAttrs는 16개까지.
   */
  FD.projectFDs = function (subAttrs, fds, opts = {}) {
    const sub = attrList(subAttrs), c = mk(fdList(fds), sub), k = sub.length;
    if (k > 16) throw new Error("사영할 속성이 16개를 넘으면 계산하지 않는다");
    const Sm = c.m(sub), cl = new Array(1 << k).fill(0), loc = S.range(k, (i) => 1 << c.idx.get(sub[i]));
    const glob = (s) => { let g = 0; for (let i = 0; i < k; i++) if (s & (1 << i)) g |= loc[i]; return g; };
    const toLoc = (g) => { let s = 0; for (let i = 0; i < k; i++) if (g & loc[i]) s |= 1 << i; return s; };
    const P = [];
    for (const s of subsetsBySize(k)) {
      cl[s] = toLoc(clo(glob(s), c.Fm) & Sm);
      for (const b of bitsOf(cl[s] & ~s)) if (!bitsOf(s).some((e) => popc(s) > 1 && cl[s & ~e] & b)) P.push([glob(s), glob(b)]);
    }
    const c2 = { F: [], Fm: P, un: c.un };
    let out = coverMask(c2).map(([l, r]) => [c.un(l), c.un(r)]);
    if (opts.combine) out = FD.combine(out);
    return out;
  };
  /**
   * 정규형 판정: → { nf: "1NF"|"2NF"|"3NF"|"BCNF"(만족하는 가장 높은 것), keys, prime, violations: {"2NF":[…], "3NF":[…], "BCNF":[…]} }
   * 릴레이션은 이미 1NF(원자 값)라고 본다. 위반 목록은 [lhs, [속성]] 쌍:
   *   "BCNF": 주어진 종속(오른쪽을 한 속성씩, 자명한 것 제외) 중 왼쪽이 슈퍼키가 아닌 것
   *   "3NF":  그중 오른쪽이 주요 속성이 아닌 것   (F만 검사해도 F⁺ 전체를 검사한 것과 같다)
   *   "2NF":  부분 종속 — 어떤 후보 키의 진부분집합 X가 비주요 속성 A를 결정(X → A가 F⁺에 있고 X가 최소). 주어진 종속에 없어도 찾는다.
   * 종속에 allAttrs 밖의 속성이 있으면 먼저 allAttrs로 사영한다.
   */
  FD.normalForm = function (allAttrs, fds) {
    const all = attrList(allAttrs), F = prepR(all, fdList(fds)), c = mk(F, all), R = c.m(all);
    const keys = keysMask(c, R), prime = keys.reduce((s, k) => s | k, 0);
    const isSK = (X) => (clo(X, c.Fm) & R) === R;
    const single = [];
    c.Fm.forEach(([l, r]) => bitsOf(r & ~l).forEach((b) => { if (!single.some((s) => s[0] === l && s[1] === b)) single.push([l, b]); }));
    const bcnf = single.filter(([l]) => !isSK(l)), nf3 = bcnf.filter(([, b]) => !(b & prime));
    const nf2 = [];
    for (const K of keys) {
      const kb = bitsOf(K);
      for (const s of subsetsBySize(kb.length)) {
        let X = 0;
        kb.forEach((b, i) => { if (s & (1 << i)) X |= b; });
        if (X === K) continue;
        for (const b of bitsOf(clo(X, c.Fm) & R & ~X & ~prime)) {
          if (bitsOf(X).some((e) => popc(X) > 1 && clo(X & ~e, c.Fm) & b)) continue;
          if (!nf2.some((v) => v[0] === X && v[1] === b)) nf2.push([X, b]);
        }
      }
    }
    const out = (L) => L.map(([l, b]) => [c.un(l), c.un(b)]);
    const nf = nf2.length ? "1NF" : nf3.length ? "2NF" : bcnf.length ? "3NF" : "BCNF";
    return { nf, keys: keys.map(c.un), prime: c.un(prime), violations: { "2NF": out(nf2), "3NF": out(nf3), BCNF: out(bcnf) } };
  };
  /**
   * BCNF 분해: → { schemas: [[속성…], …], steps }
   * 스키마 Ri에서 위반 X → Z를 이 순서로 찾는다:
   *   ① 주어진 종속을 입력 순서대로: 왼쪽 X ⊆ Ri이고 X⁺ ∩ Ri ≠ Ri(X가 Ri의 슈퍼키가 아님)이며 Z = (X⁺ ∩ Ri) − X가 비어 있지 않은 첫 종속
   *   ② 없으면 Ri의 부분집합 X를 크기 오름차순·전체 순서 사전순으로 보며 같은 조건의 첫 X(사영된 종속에서의 위반)
   * 찾으면 R1 = X ∪ Z(= X⁺ ∩ Ri), R2 = Ri − Z로 나누고 R1, R2 순서로 다시 분해한다(깊이 우선).
   * steps: 나눌 때 {schema, fd:[X, Z], via:"given"|"derived", parts:[R1, R2]}, BCNF로 확정될 때 {schema, bcnf:true}
   * 결과는 항상 무손실이지만 종속성을 보존하지 않을 수 있다.
   */
  FD.bcnfDecompose = function (attrs, fds) {
    const all = attrList(attrs), F = prepR(all, fdList(fds)), c = mk(F, all);
    const steps = [], out = [];
    const viol = (Ri, X) => { const cl = clo(X, c.Fm) & Ri, Z = cl & ~X; return Z && cl !== Ri ? Z : 0; };
    const find = (Ri) => {
      for (const [l] of c.Fm) if ((l & Ri) === l) { const Z = viol(Ri, l); if (Z) return { X: l, Z, via: "given" }; }
      const bs = bitsOf(Ri);
      for (const s of subsetsBySize(bs.length)) {
        let X = 0;
        bs.forEach((b, i) => { if (s & (1 << i)) X |= b; });
        if (X === Ri) continue;
        const Z = viol(Ri, X);
        if (Z) return { X, Z, via: "derived" };
      }
      return null;
    };
    const rec = (Ri) => {
      const v = find(Ri);
      if (!v) { out.push(Ri); steps.push({ schema: c.un(Ri), bcnf: true }); return; }
      const R1 = v.X | v.Z, R2 = Ri & ~v.Z;
      steps.push({ schema: c.un(Ri), fd: [c.un(v.X), c.un(v.Z)], via: v.via, parts: [c.un(R1), c.un(R2)] });
      rec(R1); rec(R2);
    };
    if (all.length) rec(c.m(all));
    return { schemas: out.map(c.un), steps };
  };
  /**
   * 3NF 합성: → { schemas, cover, keyAdded: 키|null, removed: [지운 스키마] }
   * ① 최소 커버(DB.fd.minimalCover와 같은 순서) ② 왼쪽이 같은 종속끼리 묶어 스키마 X ∪ (오른쪽들), 처음 나온 순서
   * ③ 어느 스키마도 후보 키를 품지 않으면 첫 후보 키(DB.fd.keys 순서)를 스키마로 더한다
   * ④ 다른 스키마에 포함되는 스키마를 지운다(같으면 앞의 것을 남긴다). 결과는 무손실이고 종속성을 보존한다.
   */
  FD.synth3NF = function (attrs, fds) {
    const all = attrList(attrs), F = prepR(all, fdList(fds)), c = mk(F, all), R = c.m(all);
    const G = coverMask(c), groups = [], at = new Map();
    G.forEach(([l, r]) => { if (at.has(l)) groups[at.get(l)] |= r; else { at.set(l, groups.length); groups.push(l | r); } });
    const keys = keysMask(c, R);
    let keyAdded = null;
    if (keys.length && !groups.some((s) => keys.some((K) => (K & s) === K))) { groups.push(keys[0]); keyAdded = c.un(keys[0]); }
    const removed = [], schemas = [];
    groups.forEach((s, i) => {
      if (groups.some((t, j) => j !== i && (s & t) === s && (s !== t || j < i))) removed.push(c.un(s)); else schemas.push(c.un(s));
    });
    return { schemas, cover: G.map(([l, r]) => [c.un(l), c.un(r)]), keyAdded, removed };
  };
  /**
   * 무손실 조인 분해 판정(체이스): → { lossless, row(모두 a인 첫 행, 없으면 −1), cols, initial, tableau, steps }
   * 표의 행 i는 분해의 Ri, 열 j는 attrs[j]. Ri에 있는 속성은 "a{j}"(구별 기호), 없으면 "b{i}{j}"(1부터, 번호가 10 이상이면 b{i}_{j}).
   * 종속 X → A(오른쪽을 한 속성씩, 입력 순서)를 바꿈이 없을 때까지 되풀이한다: X 열이 같은 행들의 A 열을 같게 만든다.
   *   그중 a가 있으면 a로, 없으면 그 행들 중 가장 위 행의 기호로. 바뀐 기호는 그 열 전체에서 바꾼다.
   * steps: [{fd:[X,[A]], rows:[같아진 행 번호들], col:A, from:[바뀌기 전 기호들], to, tableau}] (500개까지)
   */
  FD.isLossless = function (attrs, decomposition, fds) {
    const cols = attrList(attrs), D = (decomposition || []).map(attrList), n = cols.length, F = prepR(cols, fdList(fds));
    const ci = new Map(cols.map((a, j) => [a, j]));
    const T = D.map((Ri, i) => { const s = new Set(Ri); return cols.map((a, j) => (s.has(a) ? 0 : i * n + j + 1)); });
    const sub = (i, j) => (D.length < 10 && n < 10 ? `${i}${j}` : `${i}_${j}`);
    const name = (v, j) => (v === 0 ? `a${j + 1}` : `b${sub(Math.floor((v - 1) / n) + 1, j + 1)}`);
    const show = () => T.map((row) => row.map(name));
    const initial = show(), steps = [];
    const single = [];
    F.forEach(([l, r]) => r.filter((a) => !l.includes(a)).forEach((a) => single.push([l, a])));
    let changed = true, guard = 0;
    while (changed && guard++ < 1000) {
      changed = false;
      for (const [l, a] of single) {
        const lj = l.map((x) => ci.get(x)), aj = ci.get(a), groups = new Map();
        T.forEach((row, i) => { const k = lj.map((j) => row[j]).join(","); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
        for (const rows of groups.values()) {
          if (rows.length < 2) continue;
          const vals = rows.map((i) => T[i][aj]);
          const to = vals.includes(0) ? 0 : vals[0];
          const olds = uniq(vals.filter((v) => v !== to));
          if (!olds.length) continue;
          for (const row of T) if (olds.includes(row[aj])) row[aj] = to;
          changed = true;
          if (steps.length < 500) steps.push({ fd: [l, [a]], rows, col: a, from: olds.map((v) => name(v, aj)), to: name(to, aj), tableau: show() });
        }
      }
    }
    const row = T.findIndex((r) => r.every((v) => v === 0));
    return { lossless: row >= 0 && n > 0, row, cols, initial, tableau: show(), steps };
  };
  /**
   * 종속성 보존: 각 종속 X → Y가 분해의 사영들로 함의되는가(F⁺를 계산하지 않는 표준 방법:
   *   Z = X에서 시작해 각 Ri마다 Z ∪= (Z ∩ Ri)⁺ ∩ Ri를 바꿈이 없을 때까지, Y ⊆ Z인지 본다). → { ok, lost: [보존되지 않는 종속] }
   */
  FD.preservesDeps = function (decomposition, fds) {
    const D = (decomposition || []).map(attrList), c = mk(fdList(fds), null, D), Dm = D.map(c.m), lost = [];
    c.Fm.forEach(([l, r], i) => {
      let Z = l, prev = -1;
      while (Z !== prev) { prev = Z; for (const Ri of Dm) Z |= clo(Z & Ri, c.Fm) & Ri; }
      if ((Z & r) !== r) lost.push(c.F[i]);
    });
    return { ok: lost.length === 0, lost };
  };
  S.fd = FD;

  /* ==========================================================================
     B+트리(10·11장) — DB.bptree(opts)
     const t = DB.bptree({ maxKeys: 3, leafMax: 3, unique: true, snapshots: true });
       maxKeys m: 내부 노드의 최대 키 수(자식은 m+1개까지), 2 이상. leafMax: 리프의 최대 키 수(기본 m), 2 이상.
       unique(기본 true): 같은 키를 다시 넣으면 거절한다({ok:false, duplicate:true}).
         false면 같은 키를 여럿 넣을 수 있다(안에서는 넣은 순번을 덧붙인 (키, 순번)으로 정렬하고, 그림에는 키만 보인다).
       snapshots(기본 true): 사건마다 그 직후의 트리 그림(snapshot)을 붙인다. 큰 트리를 빠르게 돌릴 때는 false.
     규칙(교과서와 같다):
       · 탐색: 내부 노드의 키 k₁<…<k_q에서 kᵢ ≤ x < kᵢ₊₁인 i번째 자식으로 내려간다(같으면 오른쪽).
       · 리프 분할: leafMax = L개가 찬 리프에 하나가 더 들어오면 L+1개를 왼쪽 ⌈(L+1)/2⌉개, 오른쪽 나머지 ⌊(L+1)/2⌋개로 나누고
         오른쪽 리프의 첫 키를 부모에 복사해 올린다(copyUp). 리프는 next로 오른쪽 형제와 이어진다.
       · 내부 분할: 키가 m+1개가 되면 왼쪽 ⌈m/2⌉개를 남기고 그다음 키(가운데, 0부터 ⌈m/2⌉번째)를 부모로 올리고(pushUp,
         복사하지 않는다) 오른쪽에 나머지 ⌊m/2⌋개를 둔다. 루트가 쪼개지면 새 루트가 생겨 높이가 1 는다.
       · 최소 채움(루트 제외): 리프 ⌈L/2⌉개, 내부 노드 ⌊m/2⌋개(자식 ⌈(m+1)/2⌉개). 루트는 리프면 0개, 내부면 1개 이상.
       · 삭제: 리프에서 지운 뒤 모자라면 왼쪽 형제, 그다음 오른쪽 형제가 최소보다 많을 때 하나 빌려온다(borrow;
         리프는 부모의 구분 키를 새 첫 키로 고치고, 내부 노드는 부모 키를 거쳐 돌린다). 둘 다 못 빌려주면 왼쪽 형제와,
         없으면 오른쪽 형제와 합친다(merge; 내부 노드는 부모의 구분 키를 끌어내려 가운데에 넣는다). 부모가 모자라면 위로 되풀이하고,
         루트가 키 0개인 내부 노드가 되면 하나 남은 자식이 루트가 된다(shrink-root, 높이가 1 준다).
         리프의 첫 키를 지워도 위쪽 구분 키는 고치지 않는다(구분 키가 실제로 있는 키일 필요는 없다).
     메서드:
       insert(key, value) / delete(key) → { ok, duplicate?, events }
         events: [{type, …, snapshot}] 차례대로 —
           {type:"visit", node, level}                   내려가며 읽은 노드(0 = 루트)
           {type:"insert-leaf", node, key, pos} · {type:"duplicate", node, key}
           {type:"split", node, newNode, sepKey, mode:"copyUp"|"pushUp", leaf, left, right}   left/right = 나뉜 키 수
           {type:"insert-internal", node, key, pos}      부모에 구분 키가 들어감
           {type:"new-root", node, children:[a, b], sepKey}
           {type:"delete-leaf", node, key, pos} · {type:"not-found", node, key}
           {type:"underflow", node, keys, min}
           {type:"borrow", from, to, side:"left"|"right", leaf, key(옮긴 키), sepKey(부모의 새 구분 키), parent}
           {type:"merge", node(남는 노드), removed(사라진 노드), sepKey(부모에서 빠진 키), leaf, parent}
           {type:"shrink-root", old, node}
       search(key) → { found, value(없으면 null), path:[노드 id], pagesRead }   pagesRead = path 길이(= 높이, 같은 키가 여럿이면 +1일 수 있다)
       range(lo, hi) → { keys, values, pagesRead, leavesRead }   lo ≤ 키 ≤ hi(null이면 끝까지), pagesRead = (높이−1) + leavesRead
       height() 층 수(리프만 있으면 1, 빈 트리도 1) · size() 키 수 · nodeCount() 노드(페이지) 수 · keys() 모든 키(리프 사슬 순서)
       snapshot() → { id, leaf, keys, children?:[…], next?: 리프 id|null }  그리기용 JSON
       check(throwIt?) → 오류 메시지 배열(없으면 []). 정렬, 구분 키 범위, 채움 하한·상한, 모든 리프의 같은 깊이, 리프 사슬 순서, 크기를 본다.
       bulkLoad(sortedPairs, {fill}) → { events }  [[key, value], …](또는 키 배열)를 아래에서 위로 채운다(지금 내용은 지운다).
         리프는 round(fill·L)개, 내부 노드는 자식 round(fill·(m+1))개씩(최소 채움 이상으로 맞춤, fill 0~1, 기본 1).
         마지막 노드가 최소보다 적으면 앞 노드와 합치거나(들어가면) 둘을 반씩 나눈다. 구분 키 = 오른쪽 서브트리의 가장 작은 키.
     노드 id는 1부터 만든 순서대로 붙고 다시 쓰지 않는다. 키는 수끼리 또는 문자열끼리 비교한다(섞지 않는다).
     ========================================================================== */
  S.bptree = function (opts = {}) {
    const m = Math.max(2, Math.floor(opts.maxKeys || 4)), lm = Math.max(2, Math.floor(opts.leafMax || m));
    const unique = opts.unique !== false, snaps = opts.snapshots !== false;
    const minLeaf = Math.ceil(lm / 2), minInt = Math.floor(m / 2);
    let nodes = new Map(), nextId = 1, root = null, count = 0, uid = 0;
    const cmp = unique ? (a, b) => (a < b ? -1 : a > b ? 1 : 0) : (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]);
    const show = unique ? (k) => k : (k) => k[0];
    const newLeaf = () => { const n = { id: nextId++, leaf: true, keys: [], vals: [], next: null }; nodes.set(n.id, n); return n; };
    const newInner = () => { const n = { id: nextId++, leaf: false, keys: [], children: [] }; nodes.set(n.id, n); return n; };
    const ub = (keys, k) => { let lo = 0, hi = keys.length; while (lo < hi) { const md = (lo + hi) >> 1; if (cmp(keys[md], k) <= 0) lo = md + 1; else hi = md; } return lo; };
    const lb = (keys, k) => { let lo = 0, hi = keys.length; while (lo < hi) { const md = (lo + hi) >> 1; if (cmp(keys[md], k) < 0) lo = md + 1; else hi = md; } return lo; };
    const snap = (n) => (n.leaf ? { id: n.id, leaf: true, keys: n.keys.map(show), next: n.next ? n.next.id : null } : { id: n.id, leaf: false, keys: n.keys.map(show), children: n.children.map(snap) });
    const ev = (list, e) => { if (snaps) e.snapshot = snap(root); list.push(e); };
    const probeOf = (key) => (unique ? key : [key, -Infinity]);
    root = newLeaf();

    function insert(key, value) {
      const events = [], k = unique ? key : [key, ++uid], path = [];
      let n = root;
      while (!n.leaf) { ev(events, { type: "visit", node: n.id, level: path.length }); const i = ub(n.keys, k); path.push([n, i]); n = n.children[i]; }
      ev(events, { type: "visit", node: n.id, level: path.length });
      const pos = lb(n.keys, k);
      if (unique && pos < n.keys.length && cmp(n.keys[pos], k) === 0) { ev(events, { type: "duplicate", node: n.id, key }); return { ok: false, duplicate: true, events }; }
      n.keys.splice(pos, 0, k); n.vals.splice(pos, 0, value === undefined ? null : value); count++;
      ev(events, { type: "insert-leaf", node: n.id, key, pos });
      if (n.keys.length <= lm) return { ok: true, events };
      const right = newLeaf(), L = Math.ceil((lm + 1) / 2);
      right.keys = n.keys.splice(L); right.vals = n.vals.splice(L); right.next = n.next; n.next = right;
      let sep = right.keys[0], child = n, extra = right;
      ev(events, { type: "split", node: n.id, newNode: right.id, sepKey: show(sep), mode: "copyUp", leaf: true, left: n.keys.length, right: right.keys.length });
      for (;;) {
        if (!path.length) {
          const r = newInner(); r.keys = [sep]; r.children = [child, extra]; root = r;
          ev(events, { type: "new-root", node: r.id, children: [child.id, extra.id], sepKey: show(sep) });
          break;
        }
        const [p, i] = path.pop();
        p.keys.splice(i, 0, sep); p.children.splice(i + 1, 0, extra);
        ev(events, { type: "insert-internal", node: p.id, key: show(sep), pos: i });
        if (p.keys.length <= m) break;
        const q = newInner(), mid = Math.ceil(m / 2), up = p.keys[mid];
        q.keys = p.keys.splice(mid + 1); p.keys.pop(); q.children = p.children.splice(mid + 1);
        ev(events, { type: "split", node: p.id, newNode: q.id, sepKey: show(up), mode: "pushUp", leaf: false, left: p.keys.length, right: q.keys.length });
        sep = up; child = p; extra = q;
      }
      return { ok: true, events };
    }

    function findFirst(key) {
      const path = [];
      let n = root;
      const probe = probeOf(key);
      while (!n.leaf) { path.push(n.id); n = n.children[ub(n.keys, probe)]; }
      path.push(n.id);
      let pos = lb(n.keys, probe);
      if (!unique && pos >= n.keys.length && n.next) { n = n.next; pos = 0; path.push(n.id); }
      const found = pos < n.keys.length && show(n.keys[pos]) === key;
      return { found, n, pos, path };
    }

    function rebalance(n, path, events) {
      while (path.length) {
        const minK = n.leaf ? minLeaf : minInt;
        if (n.keys.length >= minK) return;
        ev(events, { type: "underflow", node: n.id, keys: n.keys.length, min: minK });
        const [p, i] = path.pop();
        const Ls = i > 0 ? p.children[i - 1] : null, Rs = i < p.children.length - 1 ? p.children[i + 1] : null;
        if (Ls && Ls.keys.length > minK) {
          let moved;
          if (n.leaf) { moved = Ls.keys.pop(); n.keys.unshift(moved); n.vals.unshift(Ls.vals.pop()); p.keys[i - 1] = n.keys[0]; }
          else { moved = Ls.keys.pop(); n.keys.unshift(p.keys[i - 1]); p.keys[i - 1] = moved; n.children.unshift(Ls.children.pop()); }
          ev(events, { type: "borrow", from: Ls.id, to: n.id, side: "left", leaf: n.leaf, key: show(moved), sepKey: show(p.keys[i - 1]), parent: p.id });
          return;
        }
        if (Rs && Rs.keys.length > minK) {
          let moved;
          if (n.leaf) { moved = Rs.keys.shift(); n.keys.push(moved); n.vals.push(Rs.vals.shift()); p.keys[i] = Rs.keys[0]; }
          else { moved = Rs.keys.shift(); n.keys.push(p.keys[i]); p.keys[i] = moved; n.children.push(Rs.children.shift()); }
          ev(events, { type: "borrow", from: Rs.id, to: n.id, side: "right", leaf: n.leaf, key: show(moved), sepKey: show(p.keys[i]), parent: p.id });
          return;
        }
        const [A, B, j] = Ls ? [Ls, n, i - 1] : [n, Rs, i];
        const sep = p.keys[j];
        if (A.leaf) { A.keys.push(...B.keys); A.vals.push(...B.vals); A.next = B.next; }
        else { A.keys.push(sep, ...B.keys); A.children.push(...B.children); }
        p.keys.splice(j, 1); p.children.splice(j + 1, 1); nodes.delete(B.id);
        ev(events, { type: "merge", node: A.id, removed: B.id, sepKey: show(sep), leaf: A.leaf, parent: p.id });
        n = p;
      }
      if (!n.leaf && n.keys.length === 0) { const old = n.id; root = n.children[0]; nodes.delete(old); ev(events, { type: "shrink-root", old, node: root.id }); }
    }

    function del(key) {
      const events = [];
      let k = key;
      if (!unique) { const f = findFirst(key); if (!f.found) { ev(events, { type: "not-found", node: f.n.id, key }); return { ok: false, events }; } k = f.n.keys[f.pos]; }
      const path = [];
      let n = root;
      while (!n.leaf) { ev(events, { type: "visit", node: n.id, level: path.length }); const i = ub(n.keys, k); path.push([n, i]); n = n.children[i]; }
      ev(events, { type: "visit", node: n.id, level: path.length });
      const pos = lb(n.keys, k);
      if (pos >= n.keys.length || cmp(n.keys[pos], k) !== 0) { ev(events, { type: "not-found", node: n.id, key }); return { ok: false, events }; }
      n.keys.splice(pos, 1); n.vals.splice(pos, 1); count--;
      ev(events, { type: "delete-leaf", node: n.id, key, pos });
      rebalance(n, path, events);
      return { ok: true, events };
    }

    function search(key) {
      const f = findFirst(key);
      return { found: f.found, value: f.found ? f.n.vals[f.pos] : null, path: f.path, pagesRead: f.path.length };
    }

    function range(lo, hi) {
      let n = root, pages = 0;
      const probe = lo == null ? null : probeOf(lo);
      while (!n.leaf) { pages++; n = n.children[probe == null ? 0 : ub(n.keys, probe)]; }
      const keys = [], values = [];
      let leaves = 0, pos = probe == null ? 0 : lb(n.keys, probe);
      outer: while (n) {
        leaves++;
        for (; pos < n.keys.length; pos++) { const x = show(n.keys[pos]); if (hi != null && x > hi) break outer; keys.push(x); values.push(n.vals[pos]); }
        n = n.next; pos = 0;
      }
      return { keys, values, pagesRead: pages + leaves, leavesRead: leaves };
    }

    function height() { let h = 1, n = root; while (!n.leaf) { n = n.children[0]; h++; } return h; }
    function leftmost() { let n = root; while (!n.leaf) n = n.children[0]; return n; }
    function allKeys() { const o = []; for (let n = leftmost(); n; n = n.next) for (const k of n.keys) o.push(show(k)); return o; }

    function check(throwIt) {
      const errs = [], leaves = [];
      let depth = -1, reach = 0;
      const visit = (n, d, lo, hi, isRoot) => {
        reach++;
        const K = n.keys, tag = `노드 ${n.id}`;
        for (let i = 1; i < K.length; i++) if (cmp(K[i - 1], K[i]) >= 0) errs.push(`${tag}: 키가 정렬되지 않았다`);
        for (const k of K) if ((lo != null && cmp(k, lo) < 0) || (hi != null && cmp(k, hi) >= 0)) errs.push(`${tag}: 키 ${show(k)}가 구분 키 범위 밖이다`);
        const max = n.leaf ? lm : m, min = isRoot ? (n.leaf ? 0 : 1) : n.leaf ? minLeaf : minInt;
        if (K.length > max) errs.push(`${tag}: 키 ${K.length}개 > 최대 ${max}`);
        if (K.length < min) errs.push(`${tag}: 키 ${K.length}개 < 최소 ${min}`);
        if (n.leaf) {
          if (depth < 0) depth = d; else if (depth !== d) errs.push(`${tag}: 리프 깊이 ${d} ≠ ${depth}`);
          if (n.vals.length !== K.length) errs.push(`${tag}: 값 수가 키 수와 다르다`);
          leaves.push(n);
          return;
        }
        if (n.children.length !== K.length + 1) errs.push(`${tag}: 자식 ${n.children.length}개 ≠ 키 ${K.length}+1`);
        n.children.forEach((ch, i) => visit(ch, d + 1, i ? K[i - 1] : lo, i < K.length ? K[i] : hi, false));
      };
      visit(root, 0, null, null, true);
      let n = leftmost(), i = 0, prev = null, total = 0;
      for (; n; n = n.next, i++) {
        if (leaves[i] !== n) { errs.push("리프 사슬 순서가 트리 순서와 다르다"); break; }
        for (const k of n.keys) { if (prev != null && cmp(prev, k) >= 0) errs.push("리프 사슬의 키가 정렬되지 않았다"); prev = k; total++; }
      }
      if (i !== leaves.length && !errs.length) errs.push("리프 사슬이 모든 리프를 지나지 않는다");
      if (total !== count) errs.push(`키 수 ${total} ≠ size ${count}`);
      if (reach !== nodes.size) errs.push(`닿는 노드 ${reach}개 ≠ 노드 표 ${nodes.size}개`);
      if (throwIt && errs.length) throw new Error("B+트리 불변식 위반: " + errs.slice(0, 5).join("; "));
      return errs;
    }

    function chunkSizes(n, t, lo, hi) {
      const c = Math.ceil(n / t), sizes = new Array(c).fill(t);
      sizes[c - 1] = n - t * (c - 1);
      if (c > 1 && sizes[c - 1] < lo) {
        const tot = sizes[c - 2] + sizes[c - 1];
        if (tot <= hi) { sizes.pop(); sizes[c - 2] = tot; } else { sizes[c - 2] = Math.ceil(tot / 2); sizes[c - 1] = Math.floor(tot / 2); }
      }
      return sizes;
    }

    function bulkLoad(pairs, o = {}) {
      const P = (pairs || []).map((p) => (isArr(p) ? [p[0], p.length > 1 ? p[1] : null] : [p, null]));
      for (let i = 1; i < P.length; i++) if (unique ? !(P[i - 1][0] < P[i][0]) : P[i - 1][0] > P[i][0]) throw new Error("bulkLoad: 키가 오름차순(unique면 서로 다르게)이어야 한다");
      const fill = clamp(o.fill == null ? 1 : +o.fill || 0, 0, 1), events = [];
      nodes = new Map(); nextId = 1; count = P.length; uid = 0;
      root = newLeaf();
      if (!P.length) { ev(events, { type: "bulk-leaves", nodes: [root.id] }); return { events }; }
      nodes.clear(); nextId = 1;
      const lt = clamp(Math.round(fill * lm), minLeaf, lm);
      let level = [], at = 0, prev = null;
      for (const sz of chunkSizes(P.length, lt, minLeaf, lm)) {
        const n = newLeaf();
        for (const [k, v] of P.slice(at, at + sz)) { n.keys.push(unique ? k : [k, ++uid]); n.vals.push(v); }
        at += sz;
        if (prev) prev.next = n;
        prev = n;
        level.push({ node: n, min: n.keys[0] });
      }
      root = level.length === 1 ? level[0].node : root;
      ev(events, { type: "bulk-leaves", nodes: level.map((x) => x.node.id) });
      const ct = clamp(Math.round(fill * (m + 1)), minInt + 1, m + 1);
      while (level.length > 1) {
        const up = [];
        at = 0;
        for (const sz of chunkSizes(level.length, ct, minInt + 1, m + 1)) {
          const n = newInner(), part = level.slice(at, at + sz);
          at += sz;
          n.children = part.map((x) => x.node);
          n.keys = part.slice(1).map((x) => x.min);
          up.push({ node: n, min: part[0].min });
        }
        level = up;
        root = level.length === 1 ? level[0].node : root;
        ev(events, { type: "bulk-level", nodes: level.map((x) => x.node.id) });
      }
      root = level[0].node;
      if (snaps) events[events.length - 1].snapshot = snap(root);
      return { events };
    }

    return {
      maxKeys: m, leafMax: lm, minLeaf, minInternal: minInt, unique,
      insert, delete: del, search, range, height, check, bulkLoad,
      size: () => count, nodeCount: () => nodes.size, keys: allKeys,
      snapshot: () => snap(root), rootId: () => root.id,
    };
  };
  /**
   * n개의 키를 담는 데 필요한 층 수(꽉 채웠을 때 = 가장 낮은 높이): 리프 ⌈n/leafCap⌉개에서 시작해 ⌈·/fanout⌉을 1이 될 때까지.
   * DB.btreeHeight(1e6, 200) → 3 (leafCap 기본 = fanout). n ≤ 0이면 1(빈 루트 하나).
   */
  S.btreeHeight = function (n, fanout, leafCap) {
    const f = Math.max(2, Math.floor(fanout) || 2), L = Math.max(1, Math.floor(leafCap == null ? f : leafCap) || 1);
    if (!(n > 0)) return 1;
    let nodes = Math.ceil(n / L), h = 1;
    while (nodes > 1) { nodes = Math.ceil(nodes / f); h++; }
    return h;
  };
  /**
   * DB.bptree({maxKeys, leafMax})로 n개를 넣을 때 가능한 높이의 범위 → { min, max }
   * min = btreeHeight(n, m+1, L)(꽉 참), max = 최소 채움(루트 자식 2, 내부 ⌈(m+1)/2⌉, 리프 ⌈L/2⌉)에서의 가장 큰 높이.
   */
  S.btreeHeightRange = function (n, maxKeys, leafMax) {
    const m = Math.max(2, Math.floor(maxKeys) || 2), L = Math.max(2, Math.floor(leafMax == null ? m : leafMax) || 2);
    const min = S.btreeHeight(n, m + 1, L);
    if (!(n > 0)) return { min, max: 1 };
    const fan = Math.floor(m / 2) + 1, leaf = Math.ceil(L / 2);
    let h = 1;
    while (2 * Math.pow(fan, h - 1) * leaf <= n) h++;
    return { min, max: h };
  };
  /**
   * 내부 노드 하나(페이지 하나)의 팬아웃(최대 자식 수): 포인터 f개와 키 f−1개가 들어가는 가장 큰 f
   *   f = ⌊(pageBytes − headerBytes + keyBytes) / (keyBytes + ptrBytes)⌋. 기본값 8 KB 페이지, 키 8 B, 포인터 8 B, 헤더 0 → 512.
   */
  S.fanout = function (o = {}) {
    const P = o.pageBytes == null ? 8192 : o.pageBytes, K = o.keyBytes == null ? 8 : o.keyBytes, Pt = o.ptrBytes == null ? 8 : o.ptrBytes, H = o.headerBytes || 0;
    return K + Pt > 0 ? Math.max(2, Math.floor((P - H + K) / (K + Pt))) : 2;
  };

  /* ==========================================================================
     버퍼 풀(9장)
     ========================================================================== */
  /**
   * 버퍼 풀 교체 정책 시뮬레이션: DB.bufferSim(refs, frames, policy, opts)
   *   refs: 페이지 id(수나 문자열) 배열. 원소가 {p, dirty, pin, unpin}이면 dirty는 이 참조가 페이지를 고침(더티 비트),
   *         pin은 참조 뒤 고정 횟수 +1(고정된 프레임은 내보내지 않는다), unpin은 −1.
   *   frames: 프레임 수(0이면 모든 참조가 실패).
   *   policy: "lru"(가장 오래전에 쓴 것) · "fifo"(가장 먼저 들어온 것) · "mru"(가장 최근에 쓴 것)
   *     · "clock"(참조 비트: 들어올 때와 적중 때 1. 시계바늘이 1이면 0으로 바꾸고 넘어가고 0인 프레임을 내보낸다.
   *        빈 프레임은 앞 번호부터 채우고 바늘은 그대로. 내보낸 뒤 바늘은 그다음 프레임)
   *     · "lru2"(LRU-K, K = 2: 끝에서 두 번째 참조 시각이 가장 오래된 것. 참조가 한 번뿐인 페이지는 −∞로 먼저 나가고,
   *        같으면 LRU. 내보낸 페이지의 기록도 계속 기억한다 — opts.retain = false면 버퍼에 있는 동안만)
   *     · "opt"(벨레이디: 다음 사용이 가장 먼 것, 다시 안 쓰면 무한대. 비교용, 미래를 안다)
   *   동률은 프레임 번호가 작은 쪽을 내보낸다. 빈 프레임이 있으면 앞 번호부터 쓴다.
   * → { hits, misses, writes(더티 페이지를 내보낸 횟수), failed(빈 프레임도 내보낼 프레임도 없던 참조), hitRate,
   *     dirtyAtEnd, trace: [{i, ref, hit, frame, frames:[페이지|null], evicted(페이지|null), dirtyEvict, dirty:[bool],
   *     hand·refBits(clock), pins:[수]}], truncated }   trace는 opts.maxTrace(기본 5000)개까지
   */
  S.bufferSim = function (refs, frames, policy = "lru", opts = {}) {
    const F = Math.max(0, Math.floor(frames) || 0), maxTrace = opts.maxTrace == null ? 5000 : opts.maxTrace;
    const R = (refs || []).map((r) => (r !== null && typeof r === "object" ? { p: r.p, dirty: !!r.dirty, pin: !!r.pin, unpin: !!r.unpin } : { p: r, dirty: false, pin: false, unpin: false }));
    const slot = new Array(F).fill(null), loadT = new Array(F).fill(0), lastT = new Array(F).fill(0), dirty = new Array(F).fill(false);
    const refBit = new Array(F).fill(0), pins = new Array(F).fill(0), nextUse = new Array(F).fill(Infinity);
    const where = new Map(), hist = new Map(), retain = opts.retain !== false;
    const nxt = new Array(R.length).fill(Infinity), seen = new Map();
    for (let i = R.length - 1; i >= 0; i--) { const k = R[i].p; if (seen.has(k)) nxt[i] = seen.get(k); seen.set(k, i); }
    let hand = 0, hits = 0, misses = 0, writes = 0, failed = 0, truncated = false;
    const trace = [];
    const pick = (better) => { let v = -1; for (let f = 0; f < F; f++) if (!pins[f] && (v < 0 || better(f, v))) v = f; return v; };
    const victim = () => {
      switch (policy) {
        case "fifo": return pick((f, v) => loadT[f] < loadT[v]);
        case "mru": return pick((f, v) => lastT[f] > lastT[v]);
        case "opt": return pick((f, v) => nextUse[f] > nextUse[v]);
        case "lru2": {
          const prev = (f) => { const h = hist.get(slot[f]); return h && h.length > 1 ? h[1] : -Infinity; };
          return pick((f, v) => prev(f) < prev(v) || (prev(f) === prev(v) && lastT[f] < lastT[v]));
        }
        case "clock": {
          for (let s = 0; s < 2 * F + 1; s++) {
            const f = hand;
            hand = (hand + 1) % F;
            if (pins[f]) continue;
            if (refBit[f]) refBit[f] = 0; else return f;
          }
          return -1;
        }
        default: return pick((f, v) => lastT[f] < lastT[v]);
      }
    };
    R.forEach((r, i) => {
      let f = where.has(r.p) ? where.get(r.p) : -1, evicted = null, dirtyEvict = false;
      const hit = f >= 0;
      if (hit) hits++;
      else {
        misses++;
        f = slot.indexOf(null);
        if (f < 0 && F > 0) {
          f = victim();
          if (f >= 0) {
            evicted = slot[f]; dirtyEvict = dirty[f];
            if (dirtyEvict) writes++;
            where.delete(evicted);
            if (!retain) hist.delete(evicted);
          }
        }
        if (f >= 0) { slot[f] = r.p; where.set(r.p, f); loadT[f] = i; dirty[f] = false; pins[f] = 0; }
        else failed++;
      }
      if (f >= 0) {
        lastT[f] = i; refBit[f] = 1; nextUse[f] = nxt[i];
        if (r.dirty) dirty[f] = true;
        if (r.pin) pins[f]++;
        if (r.unpin && pins[f] > 0) pins[f]--;
        const h = hist.get(r.p);
        hist.set(r.p, h ? [i, h[0]] : [i]);
      }
      if (trace.length < maxTrace) {
        const e = { i, ref: r.p, hit, frame: f, frames: slot.slice(), evicted, dirtyEvict, dirty: dirty.slice(), pins: pins.slice() };
        if (policy === "clock") { e.hand = hand; e.refBits = refBit.slice(); }
        trace.push(e);
      } else truncated = true;
    });
    return { hits, misses, writes, failed, hitRate: R.length ? hits / R.length : 0, dirtyAtEnd: dirty.filter((d, f) => d && slot[f] !== null).length, trace, truncated };
  };
  /**
   * 참조열 만들기: DB.refString(kind, n, seed, opts) → 페이지 번호 배열(길이 n)
   *   "uniform": 0..P−1 균등 (opts.pages P, 기본 100)
   *   "zipf":    0..P−1, 확률 ∝ 1/(i+1)^s (opts.skew s, 기본 1). 0번이 가장 뜨겁다
   *   "scan":    0, 1, …, P−1을 되풀이(순차 스캔)
   *   "mixed":   뜨거운 페이지 0..H−1에 대한 점 조회(opts.hot H 기본 10, opts.skew가 있으면 그 안에서 지프)를 opts.scanEvery번(기본 100)
   *              한 뒤 H..H+L−1을 한 번 순차 스캔(opts.scanLen L, 기본 P)하는 것을 되풀이 — LRU의 순차 넘침을 보여 준다
   *   opts.writeFrac > 0이면 원소가 {p, dirty}(그 확률로 dirty)
   */
  S.refString = function (kind = "uniform", n = 100, seed = 1, opts = {}) {
    const r = S.rng(seed), N = Math.max(0, Math.floor(n) || 0), P = Math.max(1, Math.floor(opts.pages || 100));
    const zipfOf = (k, s) => { const w = S.range(k, (i) => 1 / Math.pow(i + 1, s)), tot = S.sum(w); let acc = 0; return w.map((x) => (acc += x / tot)); };
    const draw = (cdf) => { const u = r(); let lo = 0, hi = cdf.length - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (cdf[md] < u) lo = md + 1; else hi = md; } return lo; };
    let out = [];
    if (kind === "zipf") { const cdf = zipfOf(P, opts.skew == null ? 1 : opts.skew); for (let i = 0; i < N; i++) out.push(draw(cdf)); }
    else if (kind === "scan") for (let i = 0; i < N; i++) out.push(i % P);
    else if (kind === "mixed") {
      const H = Math.max(1, Math.floor(opts.hot || 10)), L = Math.max(0, Math.floor(opts.scanLen == null ? P : opts.scanLen)), E = Math.max(1, Math.floor(opts.scanEvery || 100));
      const cdf = opts.skew != null ? zipfOf(H, opts.skew) : null;
      while (out.length < N) {
        for (let i = 0; i < E && out.length < N; i++) out.push(cdf ? draw(cdf) : r.int(H));
        for (let i = 0; i < L && out.length < N; i++) out.push(H + i);
      }
    } else for (let i = 0; i < N; i++) out.push(r.int(P));
    if (opts.writeFrac > 0) out = out.map((p) => ({ p, dirty: r() < opts.writeFrac }));
    return out;
  };

  /* ==========================================================================
     정렬·조인 비용(13·14장) — 라마크리슈난·게르케 교재의 페이지 I/O 모형
     M, N = R, S의 페이지 수, pR, pS = 페이지당 튜플 수, B = 버퍼 페이지 수. 결과를 쓰는 비용은 세지 않는다(교재와 같다).
     ========================================================================== */
  const cost = {};
  /**
   * 외부 병합 정렬: DB.cost.extSort(N, B) → { runs0, passes, io, runs:[단계마다 런 수], N, B }
   *   0단계: B페이지씩 읽어 정렬해 ⌈N/B⌉개의 런. 이후 (B−1)-방향 병합으로 런 수가 ⌈·/(B−1)⌉씩 줄어 1이 될 때까지.
   *   passes = 1 + ⌈log_{B−1}⌈N/B⌉⌉ (로그 대신 실제로 나눠 센다), 단계마다 모두 읽고 쓰므로 io = 2N·passes.
   *   B는 3 이상으로 올린다. N ≤ 0이면 모두 0.  예: N = 108, B = 5 → 런 22 → 6 → 2 → 1, 4단계, 864 I/O.
   */
  cost.extSort = function (N, B) {
    N = Math.max(0, Math.ceil(N) || 0); B = Math.max(3, Math.floor(B) || 3);
    if (!N) return { runs0: 0, passes: 0, io: 0, runs: [], N, B };
    const runs = [Math.ceil(N / B)];
    while (runs[runs.length - 1] > 1) runs.push(Math.ceil(runs[runs.length - 1] / (B - 1)));
    return { runs0: runs[0], passes: runs.length, io: 2 * N * runs.length, runs, N, B };
  };
  /**
   * 조인 비용 식: DB.cost.join(algo, {M, N, pR, pS, B, probe, sortedR, sortedS, refined, grace, fudge}) → { io, detail, … }
   *   "snl"  단순(튜플 단위) 중첩 루프: M + pR·M·N
   *   "pnl"  페이지 중첩 루프:          M + M·N
   *   "bnl"  블록 중첩 루프:            M + ⌈M/(B−2)⌉·N   (바깥 블록 B−2쪽, 안쪽 입력 1쪽, 출력 1쪽)
   *   "inl"  인덱스 중첩 루프:          M + pR·M·probe    (probe = 바깥 튜플 하나당 인덱스 탐색과 맞는 튜플 읽기 비용, 기본 2.2:
   *                                                        해시 인덱스 1.2 + 클러스터형 데이터 1쪽. 교재처럼 상황에 맞게 준다)
   *   "smj"  정렬 병합: 정렬 비용(extSort, 이미 정렬된 쪽은 0) + 병합 M + N  (교재 예: 7,500)
   *          refined면 ⌈M/B⌉ + ⌈N/B⌉ ≤ B − 1일 때(대략 B > √(큰 쪽)) 마지막 병합과 조인을 합쳐 3(M+N)  (교재 예: 4,500)
   *   "hash" 그레이스 해시: 작은 쪽(빌드)을 B−1개로 분할하는 단계를 k번(분할 하나가 B−2쪽 안에 들어갈 때까지:
   *          fudge·빌드/(B−1)^k ≤ B−2), io = 2(M+N)·k + (M+N). 보통 k = 1이 되는 조건은 B > √(fudge·빌드)쯤이고 그때 3(M+N).
   *          빌드 쪽이 처음부터 B−2쪽 안에 들어가면 분할 없이 M + N(메모리 해시 조인). grace = true면 적어도 한 번 분할한다.
   *   detail은 숫자를 넣은 식 글자. 예: M=1000, N=500, pR=100, B=102 → pnl 501,000 · bnl 6,000 · hash 4,500
   */
  cost.join = function (algo, p = {}) {
    const M = Math.max(0, +p.M || 0), N = Math.max(0, +p.N || 0), pR = p.pR == null ? 1 : Math.max(0, +p.pR || 0);
    const B = Math.max(3, Math.floor(p.B) || 3), f = S.big;
    switch (algo) {
      case "snl": { const io = M + pR * M * N; return { io, detail: `M + pR·M·N = ${f(M)} + ${f(pR)}·${f(M)}·${f(N)} = ${f(io)}` }; }
      case "pnl": { const io = M + M * N; return { io, detail: `M + M·N = ${f(M)} + ${f(M)}·${f(N)} = ${f(io)}` }; }
      case "bnl": { const blocks = Math.ceil(M / (B - 2)), io = M + blocks * N; return { io, blocks, detail: `M + ⌈M/(B−2)⌉·N = ${f(M)} + ${f(blocks)}·${f(N)} = ${f(io)}` }; }
      case "inl": { const probe = p.probe == null ? 2.2 : Math.max(0, +p.probe || 0), io = M + pR * M * probe; return { io, probe, detail: `M + pR·M·탐색 = ${f(M)} + ${f(pR)}·${f(M)}·${probe} = ${f(io)}` }; }
      case "smj": {
        if (p.refined && !p.sortedR && !p.sortedS && Math.ceil(M / B) + Math.ceil(N / B) <= B - 1) { const io = 3 * (M + N); return { io, refined: true, sortR: 2 * M, sortS: 2 * N, merge: M + N, detail: `3(M+N) = 3·(${f(M)}+${f(N)}) = ${f(io)}` }; }
        const sR = p.sortedR ? 0 : cost.extSort(M, B).io, sS = p.sortedS ? 0 : cost.extSort(N, B).io, io = sR + sS + M + N;
        return { io, refined: false, sortR: sR, sortS: sS, merge: M + N, detail: `정렬 ${f(sR)} + ${f(sS)} + 병합 ${f(M)} + ${f(N)} = ${f(io)}` };
      }
      case "hash": {
        const build = Math.min(M, N), fud = p.fudge == null ? 1 : p.fudge;
        let k = 0;
        if (p.grace || fud * build > B - 2) { k = 1; while (k < 60 && (fud * build) / Math.pow(B - 1, k) > B - 2) k++; }
        const io = 2 * (M + N) * k + (M + N);
        return { io, passes: k, detail: k ? `분할 ${k}번: 2(M+N)·${k} + (M+N) = ${f(io)}` : `빌드 쪽이 메모리에 들어감: M + N = ${f(io)}` };
      }
      default: throw new Error(`알 수 없는 조인 알고리즘: ${algo}`);
    }
  };
  S.cost = cost;

  const hashKey = (v) => { const s = typeof v + ":" + String(v); let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  /**
   * 조인을 실제로 돌려 페이지 읽기와 비교 횟수를 센다(작은 입력용): DB.joinRun(algo, R, S, opts)
   *   algo: "snl" | "pnl" | "bnl" | "inl" | "smj" | "hash"   (식은 DB.cost.join과 같은 모형)
   *   R, S: 행 배열. opts.key(두 쪽 같은 열 이름이나 함수) 또는 opts.keyR·opts.keyS. 없으면 행 자체가 키.
   *   opts.B 버퍼 페이지(기본 3, 3 이상), opts.tuplesPerPage(두 쪽, 기본 4) 또는 opts.pR·opts.pS, opts.probe(inl 탐색 비용, 기본 1),
   *   opts.sorted(smj에서 이미 정렬됨), opts.maxTrace(기본 2000)
   * 셈 규칙:
   *   snl  R 페이지를 한 번씩 읽고 R 튜플마다 S 전체를 읽는다: M + |R|·N.  비교 |R|·|S|
   *   pnl  R 페이지마다 S 전체: M + M·N.   bnl  R을 B−2쪽 블록으로, 블록마다 S 전체: M + ⌈M/(B−2)⌉·N  (비교는 블록 안 모든 쌍)
   *   inl  S의 키 인덱스가 이미 있다고 보고 R 튜플마다 probe쪽: M + |R|·probe.  비교 = 탐색에서 본 S 튜플 수
   *   smj  정렬 I/O는 식(extSort 두 번, sorted면 0)으로 더하고, 병합은 페이지를 한 장씩 실제로 읽는다(같은 키 묶음을 되감으면 다시 읽음,
   *        한쪽이 끝나면 멈춤) → 병합 읽기 ≤ M + N(+되감기)
   *   hash 그레이스: 두 입력을 해시로 B−1개 분할에 나눠 쓰고(쓰기 = 분할마다 ⌈튜플/페이지당⌉쪽) 분할마다 R쪽을 올려 S쪽으로 탐사.
   *        읽기 = M + N + 쓴 쪽 수, io = 읽기 + 쓰기 ≈ 3(M+N). 비교 = 해시 탐사 횟수. 분할이 B−2쪽을 넘으면 overflow = true
   * → { out:[[r, s], …], pairs:[[R의 번호, S의 번호], …], M, N, pageReads, pageWrites, sortIO, io, comparisons, trace, truncated, overflow? }
   *   trace(한 단계씩 보기용, 누적 reads 포함): {type:"outer", rPage} · {type:"block", rPages} · {type:"inner", rPage|r, sPage, matches}
   *     · {type:"probe", r, matches} · {type:"sort", rel, io} · {type:"merge", i, j, rKey, sKey, matches} · {type:"partition", rel, page, parts}
   *     · {type:"build", part, rPages} · {type:"probe-part", part, sPages, matches}
   */
  S.joinRun = function (algo, R, Sr, opts = {}) {
    R = R || []; Sr = Sr || [];
    const kf = (k) => (typeof k === "function" ? k : k == null ? (x) => x : (x) => (x == null ? x : x[k]));
    const kR = kf(opts.keyR != null ? opts.keyR : opts.key), kS = kf(opts.keyS != null ? opts.keyS : opts.key);
    const tp = Math.max(1, Math.floor(opts.tuplesPerPage) || 4), pR = Math.max(1, Math.floor(opts.pR) || tp), pS = Math.max(1, Math.floor(opts.pS) || tp);
    const B = Math.max(3, Math.floor(opts.B) || 3), maxTrace = opts.maxTrace == null ? 2000 : opts.maxTrace;
    const M = Math.ceil(R.length / pR), N = Math.ceil(Sr.length / pS);
    const pageR = (p) => S.range(Math.min(pR, R.length - p * pR), (i) => p * pR + i), pageS = (p) => S.range(Math.min(pS, Sr.length - p * pS), (i) => p * pS + i);
    const out = [], pairs = [], trace = [];
    let reads = 0, writes = 0, cmp = 0, sortIO = 0, truncated = false, overflow = false;
    const T = (e) => { if (trace.length < maxTrace) { e.reads = reads; trace.push(e); } else truncated = true; };
    const emit = (i, j) => { out.push([R[i], Sr[j]]); pairs.push([i, j]); };
    const eq = (i, j) => { cmp++; const a = kR(R[i]), b = kS(Sr[j]); if (a === b && a != null) { emit(i, j); return 1; } return 0; };
    if (algo === "snl") {
      for (let p = 0; p < M; p++) {
        reads++; T({ type: "outer", rPage: p });
        for (const i of pageR(p)) for (let q = 0; q < N; q++) { reads++; let k = 0; for (const j of pageS(q)) k += eq(i, j); T({ type: "inner", r: i, rPage: p, sPage: q, matches: k }); }
      }
    } else if (algo === "pnl" || algo === "bnl") {
      const bs = algo === "pnl" ? 1 : B - 2;
      for (let p = 0; p < M; p += bs) {
        const block = S.range(Math.min(bs, M - p), (i) => p + i);
        reads += block.length; T(algo === "pnl" ? { type: "outer", rPage: p } : { type: "block", rPages: block });
        const rs = block.flatMap(pageR);
        for (let q = 0; q < N; q++) { reads++; let k = 0; for (const j of pageS(q)) for (const i of rs) k += eq(i, j); T({ type: "inner", rPage: p, rPages: block, sPage: q, matches: k }); }
      }
    } else if (algo === "inl") {
      const probe = opts.probe == null ? 1 : Math.max(0, +opts.probe || 0), idx = new Map();
      Sr.forEach((s, j) => { const k = kS(s); if (k == null) return; if (!idx.has(k)) idx.set(k, []); idx.get(k).push(j); });
      for (let p = 0; p < M; p++) {
        reads++; T({ type: "outer", rPage: p });
        for (const i of pageR(p)) { reads += probe; const js = idx.get(kR(R[i])) || []; cmp += js.length; js.forEach((j) => emit(i, j)); T({ type: "probe", r: i, matches: js.length }); }
      }
    } else if (algo === "smj") {
      if (!opts.sorted) { const a = cost.extSort(M, B).io, b = cost.extSort(N, B).io; sortIO = a + b; T({ type: "sort", rel: "R", io: a }); T({ type: "sort", rel: "S", io: b }); }
      const ord = (A, k) => S.range(A.length).filter((i) => k(A[i]) != null).sort((x, y) => { const a = k(A[x]), b = k(A[y]); return a < b ? -1 : a > b ? 1 : x - y; });
      const Ri = ord(R, kR), Si = ord(Sr, kS);
      let curR = -1, curS = -1;
      const touchR = (pos) => { const pg = Math.floor(pos / pR); if (pg !== curR) { curR = pg; reads++; } };
      const touchS = (pos) => { const pg = Math.floor(pos / pS); if (pg !== curS) { curS = pg; reads++; } };
      let i = 0, j = 0;
      while (i < Ri.length && j < Si.length) {
        touchR(i); touchS(j); cmp++;
        const a = kR(R[Ri[i]]), b = kS(Sr[Si[j]]);
        if (a < b) i++;
        else if (a > b) j++;
        else {
          let j2 = j;
          while (j2 < Si.length && kS(Sr[Si[j2]]) === a) { touchS(j2); j2++; cmp++; }
          let k = 0;
          while (i < Ri.length && kR(R[Ri[i]]) === a) { touchR(i); cmp++; for (let q = j; q < j2; q++) { touchS(q); emit(Ri[i], Si[q]); k++; } i++; }
          T({ type: "merge", i, j, rKey: a, sKey: b, matches: k });
          j = j2;
        }
      }
    } else if (algo === "hash") {
      const k = B - 1, partR = S.range(k, () => []), partS = S.range(k, () => []);
      for (let p = 0; p < M; p++) { reads++; const c = new Array(k).fill(0); for (const i of pageR(p)) { const h = kR(R[i]); if (h == null) continue; const q = hashKey(h) % k; partR[q].push(i); c[q]++; } T({ type: "partition", rel: "R", page: p, parts: c }); }
      for (let p = 0; p < N; p++) { reads++; const c = new Array(k).fill(0); for (const j of pageS(p)) { const h = kS(Sr[j]); if (h == null) continue; const q = hashKey(h) % k; partS[q].push(j); c[q]++; } T({ type: "partition", rel: "S", page: p, parts: c }); }
      for (let q = 0; q < k; q++) { writes += Math.ceil(partR[q].length / pR) + Math.ceil(partS[q].length / pS); }
      for (let q = 0; q < k; q++) {
        const rp = Math.ceil(partR[q].length / pR), sp = Math.ceil(partS[q].length / pS);
        if (rp > B - 2) overflow = true;
        reads += rp; T({ type: "build", part: q, rPages: rp });
        const ht = new Map();
        partR[q].forEach((i) => { const key = kR(R[i]); if (!ht.has(key)) ht.set(key, []); ht.get(key).push(i); });
        let mt = 0;
        reads += sp;
        partS[q].forEach((j) => { cmp++; (ht.get(kS(Sr[j])) || []).forEach((i) => { emit(i, j); mt++; }); });
        T({ type: "probe-part", part: q, sPages: sp, matches: mt });
      }
    } else throw new Error(`알 수 없는 조인 알고리즘: ${algo}`);
    const res = { out, pairs, M, N, pageReads: reads, pageWrites: writes, sortIO, io: reads + writes + sortIO, comparisons: cmp, trace, truncated };
    if (algo === "hash") res.overflow = overflow;
    return res;
  };

  /* ==========================================================================
     스케줄과 동시성 제어(15·16·17장) — DB.sched
     연산: {t: 트랜잭션 번호(정수), op: "R"|"W"|"C"|"A", item: 항목 이름(C·A는 null)}
     철회(A)한 트랜잭션의 연산은 충돌·우선순위 그래프·직렬 가능성 판정에서 뺀다(커밋된 투영). 끝나지 않은 트랜잭션은 넣는다.
     트랜잭션의 나이는 번호로 본다: 번호가 작을수록 먼저 시작한(오래된) 트랜잭션.
     ========================================================================== */
  const sched = {};
  const OPRE = /([RWCA])\s*(\d+)\s*(?:[(\[]\s*([A-Za-z0-9_가-힣]+)\s*[)\]])?/iy;
  /**
   * 스케줄 글자 읽기: DB.sched.parse("R1(A) W2(A) R1(B) C1 C2") → [{t:1, op:"R", item:"A"}, …]
   *   r1(A) · w1[A] · R1 (A) 모두 된다. 구분은 공백·쉼표·세미콜론. C1 커밋, A1 철회. 틀리면 위치를 밝힌 한국어 Error를 던진다.
   */
  sched.parse = function (text) {
    const s = String(text == null ? "" : text), ops = [];
    let i = 0;
    while (i < s.length) {
      if (/[\s,;]/.test(s[i])) { i++; continue; }
      OPRE.lastIndex = i;
      const mm = OPRE.exec(s);
      if (!mm) throw new Error(`${i + 1}번째 글자에서 연산을 읽을 수 없다: "${s.slice(i, i + 8)}" (예: R1(A) W2(B) C1)`);
      const op = mm[1].toUpperCase(), t = +mm[2], item = mm[3] == null ? null : mm[3];
      if ((op === "R" || op === "W") && item == null) throw new Error(`${i + 1}번째 글자: ${op}${t}에 항목이 없다(예: ${op}${t}(A))`);
      if ((op === "C" || op === "A") && item != null) throw new Error(`${i + 1}번째 글자: ${op}${t}에는 항목을 쓰지 않는다`);
      ops.push({ t, op, item });
      i = OPRE.lastIndex;
    }
    return ops;
  };
  /** 예외 대신 결과로: → { ops } 또는 { error } */
  sched.tryParse = function (text) { try { return { ops: sched.parse(text) }; } catch (e) { return { error: e.message }; } };
  const opsOf = (x) => (typeof x === "string" ? sched.parse(x) : (x || []).map((o) => ({ t: o.t, op: o.op, item: o.item == null ? null : o.item })));
  /** 연산 하나 → "R1(A)" */
  sched.opStr = (o) => o.op + o.t + (o.item != null ? `(${o.item})` : "");
  /** 연산 배열 → "R1(A) W2(A) C1" (opts.sep 기본 공백) */
  sched.format = function (ops, opts = {}) { return opsOf(ops).map(sched.opStr).join(opts.sep == null ? " " : opts.sep); };
  /** 트랜잭션 번호 목록(오름차순). opts.all이 아니면 철회한 트랜잭션을 뺀다 */
  sched.txs = function (ops, opts = {}) {
    ops = opsOf(ops);
    const ab = new Set(ops.filter((o) => o.op === "A").map((o) => o.t));
    return uniq(ops.map((o) => o.t)).filter((t) => opts.all || !ab.has(t)).sort((a, b) => a - b);
  };
  /**
   * 충돌하는 연산 쌍(다른 트랜잭션, 같은 항목, 적어도 하나가 쓰기): → [{i, j, from, to, item, kind:"RW"|"WR"|"WW", why:"R1(A) → W2(A)"}]
   * i < j는 스케줄 안 위치. 철회한 트랜잭션은 뺀다(opts.all이면 넣는다).
   */
  sched.conflicts = function (ops, opts = {}) {
    ops = opsOf(ops);
    const ab = new Set(opts.all ? [] : ops.filter((o) => o.op === "A").map((o) => o.t)), out = [];
    for (let i = 0; i < ops.length; i++) {
      const a = ops[i];
      if ((a.op !== "R" && a.op !== "W") || ab.has(a.t)) continue;
      for (let j = i + 1; j < ops.length; j++) {
        const b = ops[j];
        if ((b.op !== "R" && b.op !== "W") || ab.has(b.t) || b.t === a.t || b.item !== a.item || (a.op === "R" && b.op === "R")) continue;
        out.push({ i, j, from: a.t, to: b.t, item: a.item, kind: a.op + b.op, why: `${sched.opStr(a)} → ${sched.opStr(b)}` });
      }
    }
    return out;
  };
  /** 우선순위 그래프: → { nodes:[t…], edges:[[from, to, why(이 간선을 만든 첫 충돌)]] } (간선은 처음 생긴 순서) */
  sched.precedenceGraph = function (ops, opts = {}) {
    ops = opsOf(ops);
    const edges = [], seen = new Set();
    for (const c of sched.conflicts(ops, opts)) { const k = c.from + ">" + c.to; if (!seen.has(k)) { seen.add(k); edges.push([c.from, c.to, c.why]); } }
    return { nodes: sched.txs(ops, opts), edges };
  };
  /**
   * 충돌 직렬 가능성: → { ok:true, order:[t…](위상 정렬, 갈 수 있는 것 중 번호가 작은 것 먼저), graph }
   *                    또는 { ok:false, cycle:[t1, t2, …, t1], graph }
   */
  sched.isConflictSerializable = function (ops) {
    const g = sched.precedenceGraph(ops), indeg = new Map(g.nodes.map((t) => [t, 0]));
    g.edges.forEach(([, b]) => indeg.set(b, indeg.get(b) + 1));
    const order = [], left = new Set(g.nodes);
    while (left.size) {
      const nxt = [...left].filter((t) => indeg.get(t) === 0).sort((a, b) => a - b)[0];
      if (nxt == null) return { ok: false, cycle: findCycle(g.nodes, g.edges), graph: g };
      order.push(nxt); left.delete(nxt);
      g.edges.forEach(([a, b]) => { if (a === nxt) indeg.set(b, indeg.get(b) - 1); });
    }
    return { ok: true, order, graph: g };
  };
  /** 충돌 동등한 모든 직렬 순서(우선순위 그래프의 모든 위상 정렬, 사전순, limit개까지 기본 1000). 사이클이면 [] */
  sched.serialOrders = function (ops, limit = 1000) {
    const g = sched.precedenceGraph(ops), out = [], cur = [], used = new Set();
    const go = () => {
      if (out.length >= limit) return;
      if (cur.length === g.nodes.length) { out.push(cur.slice()); return; }
      for (const t of g.nodes) {
        if (used.has(t) || g.edges.some(([a, b]) => b === t && !used.has(a))) continue;
        used.add(t); cur.push(t); go(); cur.pop(); used.delete(t);
      }
    };
    go();
    return out;
  };
  /** 직렬 스케줄 만들기: order 순서대로 각 트랜잭션의 연산을 이어 붙인다 */
  sched.serial = function (ops, order) { ops = opsOf(ops); return order.flatMap((t) => ops.filter((o) => o.t === t)); };
  /**
   * 충돌 동등: 같은 연산들(트랜잭션마다 같은 순서)이고 충돌하는 모든 쌍의 순서가 같은가
   * → { ok } 또는 { ok:false, reason:"ops"|"order", pair?:["W1(A)", "R2(A)"] }
   */
  sched.isConflictEquivalent = function (a, b) {
    a = opsOf(a); b = opsOf(b);
    const label = (ops) => { const k = new Map(); return ops.map((o) => { const n = (k.get(o.t) || 0) + 1; k.set(o.t, n); return o.t + "#" + n; }); };
    const per = (ops) => { const m = new Map(); ops.forEach((o) => { if (!m.has(o.t)) m.set(o.t, []); m.get(o.t).push(sched.opStr(o)); }); return [...m.entries()].sort((x, y) => x[0] - y[0]).map(([t, l]) => t + ":" + l.join(" ")).join("|"); };
    if (per(a) !== per(b)) return { ok: false, reason: "ops" };
    const la = label(a), lb = label(b), posB = new Map(lb.map((l, i) => [l, i]));
    for (const c of sched.conflicts(a, { all: true })) if (posB.get(la[c.i]) > posB.get(la[c.j])) return { ok: false, reason: "order", pair: [sched.opStr(a[c.i]), sched.opStr(a[c.j])] };
    return { ok: true };
  };
  /** 읽기마다 누구의 쓰기를 읽었는가(앞서 철회한 트랜잭션의 쓰기는 건너뜀): [{j(읽기 위치), reader, item, i(쓰기 위치)|-1, writer|null}] */
  function readsFrom(ops) {
    const abortAt = new Map();
    ops.forEach((o, i) => { if (o.op === "A") abortAt.set(o.t, i); });
    const out = [];
    ops.forEach((o, j) => {
      if (o.op !== "R") return;
      let i = j - 1;
      for (; i >= 0; i--) { const w = ops[i]; if (w.op === "W" && w.item === o.item && !(abortAt.has(w.t) && abortAt.get(w.t) < j)) break; }
      out.push({ j, reader: o.t, item: o.item, i, writer: i >= 0 ? ops[i].t : null });
    });
    return out;
  }
  const endPos = (ops, kind) => { const m = new Map(); ops.forEach((o, i) => { if (o.op === kind && !m.has(o.t)) m.set(o.t, i); }); return m; };
  /**
   * 회복 가능: Tj가 Ti의 쓰기를 읽었다면 Ti가 Tj보다 먼저 커밋한다(Tj가 커밋할 때).
   * → { ok } 또는 { ok:false, pair:{writer, reader, item, i(쓰기 위치), j(읽기 위치)} }
   */
  sched.isRecoverable = function (ops) {
    ops = opsOf(ops);
    const C = endPos(ops, "C");
    for (const r of readsFrom(ops)) {
      if (r.writer == null || r.writer === r.reader || !C.has(r.reader)) continue;
      if (!C.has(r.writer) || C.get(r.writer) > C.get(r.reader)) return { ok: false, pair: { writer: r.writer, reader: r.reader, item: r.item, i: r.i, j: r.j } };
    }
    return { ok: true };
  };
  /** 연쇄 철회 방지(ACA): 커밋된 쓰기만 읽는다. → { ok } 또는 { ok:false, pair:{writer, reader, item, i, j} } */
  sched.avoidsCascadingAborts = function (ops) {
    ops = opsOf(ops);
    const C = endPos(ops, "C");
    for (const r of readsFrom(ops)) {
      if (r.writer == null || r.writer === r.reader) continue;
      if (!C.has(r.writer) || C.get(r.writer) > r.j) return { ok: false, pair: { writer: r.writer, reader: r.reader, item: r.item, i: r.i, j: r.j } };
    }
    return { ok: true };
  };
  /** 엄격: Ti가 쓴 항목은 Ti가 커밋·철회할 때까지 다른 트랜잭션이 읽지도 쓰지도 않는다. → { ok } 또는 { ok:false, pair:{writer, reader(읽거나 쓴 쪽), item, i, j, op} } */
  sched.isStrict = function (ops) {
    ops = opsOf(ops);
    const C = endPos(ops, "C"), A = endPos(ops, "A"), ended = (t, j) => (C.has(t) && C.get(t) < j) || (A.has(t) && A.get(t) < j);
    for (let j = 0; j < ops.length; j++) {
      const o = ops[j];
      if (o.op !== "R" && o.op !== "W") continue;
      for (let i = 0; i < j; i++) { const w = ops[i]; if (w.op === "W" && w.item === o.item && w.t !== o.t && !ended(w.t, j)) return { ok: false, pair: { writer: w.t, reader: o.t, item: o.item, i, j, op: o.op } }; }
    }
    return { ok: true };
  };
  /**
   * 뷰 직렬 가능성(전수: 트랜잭션 7개까지, 철회한 것은 뺀다): 어떤 직렬 순서와 읽기-출처(읽기마다 어느 쓰기 연산의 값을 읽는가, 처음 값 포함)와
   * 항목마다 마지막 쓰기 연산이 같으면 뷰 동등. → { ok:true, order } · { ok:false } · { ok:null, reason }(너무 많음)
   */
  sched.viewSerializable = function (ops) {
    ops = opsOf(ops);
    const ab = new Set(ops.filter((o) => o.op === "A").map((o) => o.t)), P = ops.filter((o) => !ab.has(o.t)), txs = sched.txs(P);
    if (txs.length > 7) return { ok: null, reason: "트랜잭션이 7개를 넘으면 전수로 보지 않는다" };
    const sig = (L) => {
      const k = new Map(), lab = L.map((o) => { const n = (k.get(o.t) || 0) + 1; k.set(o.t, n); return o.t + "#" + n; });
      const rf = readsFrom(L).map((r) => lab[r.j] + "<" + (r.i < 0 ? "init" : lab[r.i])).sort().join(",");
      const fin = new Map();
      L.forEach((o, i) => { if (o.op === "W") fin.set(o.item, lab[i]); });
      return rf + "|" + [...fin.entries()].sort((a, b) => cmpStr(a[0], b[0])).map((e) => e.join("=")).join(",");
    };
    const target = sig(P);
    let found = null;
    const perm = (rest, cur) => {
      if (found) return;
      if (!rest.length) { if (sig(sched.serial(P, cur)) === target) found = cur.slice(); return; }
      rest.forEach((t, i) => perm(rest.slice(0, i).concat(rest.slice(i + 1)), cur.concat([t])));
    };
    perm(txs, []);
    return found ? { ok: true, order: found } : { ok: false };
  };
  /**
   * 대기 그래프: lockTable = { 항목: { mode:"S"|"X", holders:[t…], queue:[{t, mode}] } } (또는 holders:[{t, mode}])
   *   대기 중인 요청마다 호환되지 않는 보유자로 간선(S–S만 호환). → { nodes, edges:[[기다리는 t, 보유한 t, 항목]], cycle|null }
   */
  sched.waitsForGraph = function (lockTable) {
    const edges = [], nodes = new Set();
    for (const item of Object.keys(lockTable || {}).sort(cmpStr)) {
      const e = lockTable[item] || {}, hs = (e.holders || []).map((h) => (typeof h === "object" ? h : { t: h, mode: e.mode || "X" }));
      hs.forEach((h) => nodes.add(h.t));
      for (const w of e.queue || []) {
        nodes.add(w.t);
        for (const h of hs) if (h.t !== w.t && (h.mode === "X" || w.mode === "X")) edges.push([w.t, h.t, item]);
      }
    }
    const ns = [...nodes].sort((a, b) => a - b);
    return { nodes: ns, edges, cycle: findCycle(ns, edges) };
  };
  /**
   * 2단계 잠금 관리자 시뮬레이터: DB.sched.run2PL(input, {strict, deadlock, autoCommit})
   *   input: 스케줄(글자나 연산 배열) — 연산을 "요청하는" 순서다. 또는 트랜잭션마다의 연산 목록 배열(글자나 배열)이면 하나씩 번갈아 요청한다.
   *   R은 공유 잠금(S), W는 배타 잠금(X)을 얻고 실행한다. S를 가진 채 W를 요청하면 다른 보유자가 없을 때 X로 올린다(upgrade).
   *   strict(기본 true): 모든 잠금을 커밋·철회 때 푼다(라마크리슈난 교재의 엄격한 2PL).
   *   strict = false(기본 2PL): 앞으로 필요한 잠금을 모두 가진 순간(잠금점) 이후, 더 쓰지 않을 항목의 잠금을 곧바로 푼다.
   *   요청이 막히면 그 트랜잭션은 기다리고 뒤 연산도 멈춘다. 매번 남은 요청을 처음부터 다시 훑어 실행할 수 있는 것을 하나 실행한다
   *   (그래서 먼저 요청한 쪽이 먼저 깨어난다). 호환성은 보유자와만 본다(대기열 순서는 따지지 않는다).
   *   deadlock: "detect"(기본; 대기 그래프에 사이클이 생기면 그 안에서 가장 젊은 = 번호가 가장 큰 트랜잭션을 철회)
   *     · "wait-die"(요청자가 모든 충돌 보유자보다 오래됐으면 기다리고, 아니면 요청자가 철회)
   *     · "wound-wait"(요청자보다 젊은 충돌 보유자를 철회시키고, 나보다 오래된 보유자만 남으면 기다린다. 기본 2PL에서 이미 잠금점을 지난 보유자는 철회하지 않는다)
   *   철회된 트랜잭션은 다시 시작하지 않는다(남은 연산은 버린다). 연쇄 철회는 일어나지 않는다(대기 중인 트랜잭션은 아직 잠금을 푼 적이 없다).
   *   autoCommit(기본 true): C나 A가 없는 트랜잭션은 마지막 연산 바로 뒤에 C를 붙인다.
   * → { schedule: 실제로 실행된 연산(A 포함), text, trace, committed, aborted, deadlocks, waits, stuck }
   *   trace: [{step, t, op, item, action:"grant"|"wait"|"release"|"deadlock"|"abort"|"commit"|"stuck", mode?, upgrade?, waited?, holders?(대기 때 막은 보유자),
   *            released?:[항목], reason?("deadlock"|"die"|"wound"|"requested"), cycle?, locks:{항목:{mode, holders}}, waiting:[{t, item, mode}], waitsFor:[[a, b]]}]
   */
  sched.run2PL = function (input, opts = {}) {
    const strict = opts.strict !== false, policy = opts.deadlock || "detect";
    let ops;
    if (isArr(input) && input.length && (typeof input[0] === "string" || isArr(input[0]))) {
      const lists = input.map(opsOf);
      ops = [];
      for (let k = 0; lists.some((l) => k < l.length); k++) lists.forEach((l) => { if (k < l.length) ops.push(l[k]); });
    } else ops = opsOf(input);
    if (opts.autoCommit !== false) {
      const last = new Map(), ended = new Set(ops.filter((o) => o.op === "C" || o.op === "A").map((o) => o.t)), o2 = [];
      ops.forEach((o, i) => last.set(o.t, i));
      ops.forEach((o, i) => { o2.push(o); if (!ended.has(o.t) && last.get(o.t) === i) o2.push({ t: o.t, op: "C", item: null }); });
      ops = o2;
    }
    const pending = ops.slice(), locks = new Map(), waiting = new Map(), committed = new Set(), aborted = new Set();
    const schedule = [], trace = [];
    let deadlocks = 0, waits = 0, stuck = false;
    const snapLocks = () => {
      const o = {};
      for (const item of [...locks.keys()].sort(cmpStr)) { const h = locks.get(item); if (h.size) o[item] = { mode: [...h.values()].includes("X") ? "X" : "S", holders: [...h.keys()].sort((a, b) => a - b) }; }
      return o;
    };
    const wf = () => {
      const e = [];
      for (const [t, w] of waiting) { const h = locks.get(w.item); if (h) for (const [u, md] of h) if (u !== t && (md === "X" || w.mode === "X")) e.push([t, u]); }
      return e.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    };
    const log = (t, op, item, action, extra = {}) => trace.push(Object.assign({ step: trace.length, t, op, item, action }, extra, { locks: snapLocks(), waiting: [...waiting.entries()].map(([u, w]) => ({ t: u, item: w.item, mode: w.mode })), waitsFor: wf() }));
    const releaseAll = (t) => { const its = []; for (const [item, h] of locks) if (h.delete(t)) its.push(item); return its.sort(cmpStr); };
    const conflictsWith = (t, item, mode) => { const h = locks.get(item), c = []; if (h) for (const [u, md] of h) if (u !== t && (mode === "X" || md === "X")) c.push(u); return c.sort((a, b) => a - b); };
    const pastLockPoint = (t) => pending.every((p) => p.t !== t || (p.op !== "R" && p.op !== "W") || (() => { const md = locks.get(p.item) && locks.get(p.item).get(t); return md === "X" || (md === "S" && p.op === "R"); })());
    const doAbort = (t, reason) => {
      aborted.add(t); waiting.delete(t);
      for (let k = pending.length - 1; k >= 0; k--) if (pending[k].t === t) pending.splice(k, 1);
      const its = releaseAll(t);
      schedule.push({ t, op: "A", item: null });
      log(t, "A", null, "abort", { reason, released: its });
    };
    const resolveCycle = () => {
      const e = wf();
      if (!e.length) return false;
      const cyc = findCycle([...waiting.keys()], e);
      if (!cyc) return false;
      deadlocks++;
      const victim = Math.max(...cyc);
      log(victim, null, null, "deadlock", { cycle: cyc });
      doAbort(victim, "deadlock");
      return true;
    };
    let guard = 0;
    while (pending.length && guard++ < 100000) {
      if (policy === "detect" && waiting.size > 1 && resolveCycle()) continue;
      let progressed = false;
      const heads = new Set();
      for (let k = 0; k < pending.length; k++) {
        const o = pending[k];
        if (heads.has(o.t)) continue;
        heads.add(o.t);
        if (o.op === "C") {
          pending.splice(k, 1); committed.add(o.t); schedule.push(o);
          log(o.t, "C", null, "commit", { released: releaseAll(o.t) });
          progressed = true; break;
        }
        if (o.op === "A") { pending.splice(k, 1); doAbort(o.t, "requested"); progressed = true; break; }
        const mode = o.op === "R" ? "S" : "X", h = locks.get(o.item), cur = h && h.get(o.t);
        let conf = cur === "X" || cur === mode ? [] : conflictsWith(o.t, o.item, mode);
        if (conf.length && policy === "wound-wait") {
          const victims = conf.filter((u) => u > o.t && (strict || !pastLockPoint(u)));
          if (victims.length) { victims.forEach((u) => doAbort(u, "wound")); progressed = true; break; }
        }
        if (!conf.length) {
          if (!locks.has(o.item)) locks.set(o.item, new Map());
          const upgrade = cur === "S" && mode === "X";
          if (cur !== "X") locks.get(o.item).set(o.t, mode);
          const waited = waiting.delete(o.t);
          pending.splice(k, 1); schedule.push(o);
          log(o.t, o.op, o.item, "grant", { mode, upgrade, waited, had: cur === "X" || cur === mode });
          if (!strict && pastLockPoint(o.t)) {
            const need = new Set(pending.filter((p) => p.t === o.t && (p.op === "R" || p.op === "W")).map((p) => p.item)), rel = [];
            for (const [item, hh] of locks) if (hh.has(o.t) && !need.has(item)) { hh.delete(o.t); rel.push(item); }
            if (rel.length) log(o.t, null, null, "release", { released: rel.sort(cmpStr) });
          }
          progressed = true; break;
        }
        if (policy === "wait-die" && conf.some((u) => u < o.t)) { doAbort(o.t, "die"); progressed = true; break; }
        const w = waiting.get(o.t);
        if (!w || w.item !== o.item || w.mode !== mode) {
          waiting.set(o.t, { item: o.item, mode }); waits++;
          log(o.t, o.op, o.item, "wait", { mode, holders: conf });
          if (policy === "detect" && resolveCycle()) { progressed = true; break; }
        }
      }
      if (!progressed) {
        if (policy === "detect" && resolveCycle()) continue;
        stuck = true; log(null, null, null, "stuck");
        break;
      }
    }
    const sortN = (s) => [...s].sort((a, b) => a - b);
    return { schedule, text: sched.format(schedule), trace, committed: sortN(committed), aborted: sortN(aborted), deadlocks, waits, stuck };
  };
  /**
   * 무작위 스케줄: DB.sched.randomSchedule(nTx, nOps, items, seed, opts) → 연산 배열
   *   트랜잭션 1..nTx가 각각 R/W nOps개(쓰기 확률 opts.writeFrac, 기본 0.5)를 items(이름 배열, 또는 개수 k면 A, B, C…)에서 고르고,
   *   opts.commit(기본 true)이면 끝에 C. 트랜잭션 안의 순서를 지키며 무작위로 끼워 섞는다.
   */
  sched.randomSchedule = function (nTx = 2, nOps = 3, items = ["A", "B"], seed = 1, opts = {}) {
    const r = S.rng(seed), its = typeof items === "number" ? S.range(Math.max(1, items), (i) => String.fromCharCode(65 + (i % 26)) + (i >= 26 ? Math.floor(i / 26) : "")) : items && items.length ? items : ["A"];
    const wf = opts.writeFrac == null ? 0.5 : opts.writeFrac, lists = [];
    for (let t = 1; t <= nTx; t++) {
      const l = S.range(Math.max(0, nOps), () => ({ t, op: r() < wf ? "W" : "R", item: its[r.int(its.length)] }));
      if (opts.commit !== false) l.push({ t, op: "C", item: null });
      lists.push(l);
    }
    const out = [];
    for (;;) {
      const live = lists.filter((l) => l.length);
      if (!live.length) break;
      out.push(live[r.int(live.length)].shift());
    }
    return out;
  };
  S.sched = sched;

  /* ==========================================================================
     히스토그램과 추정(14장) — DB.hist, DB.est
     ========================================================================== */
  const hist = {};
  /**
   * 등폭 히스토그램: → { kind:"equi-width", n, min, max, buckets:[{lo, hi, count, ndv}] }
   *   구간 [lo, hi), 마지막만 hi 포함. 폭 = (max−min)/buckets. 모든 값이 같으면 구간 하나. 빈 입력이면 buckets: []. 수가 아닌 값은 뺀다.
   */
  hist.equiWidth = function (values, buckets = 10) {
    const xs = (values || []).filter(Number.isFinite), n = xs.length;
    if (!n) return { kind: "equi-width", n: 0, min: 0, max: 0, buckets: [] };
    const mn = S.min(xs), mx = S.max(xs), b = Math.max(1, Math.floor(buckets) || 1);
    if (mn === mx) return { kind: "equi-width", n, min: mn, max: mx, buckets: [{ lo: mn, hi: mx, count: n, ndv: 1 }] };
    const w = (mx - mn) / b, bs = S.range(b, (i) => ({ lo: mn + i * w, hi: i === b - 1 ? mx : mn + (i + 1) * w, count: 0, ndv: 0 })), sets = bs.map(() => new Set());
    for (const v of xs) {
      let i = Math.min(b - 1, Math.floor((v - mn) / w));
      while (i < b - 1 && v >= bs[i + 1].lo) i++;
      while (i > 0 && v < bs[i].lo) i--;
      bs[i].count++; sets[i].add(v);
    }
    bs.forEach((x, i) => { x.ndv = sets[i].size; });
    return { kind: "equi-width", n, min: mn, max: mx, buckets: bs };
  };
  /**
   * 등깊이(등빈도) 히스토그램: 정렬한 값을 개수가 거의 같게(⌊i·n/b⌋에서 자름) 나눈다. → { kind:"equi-depth", n, min, max, buckets:[{lo, hi, count, ndv}] }
   *   구간 [lo, hi]는 그 구간의 실제 최솟값·최댓값(닫힌 구간). 같은 값이 경계에 걸치면 두 구간에 함께 나타날 수 있다. 구간 수는 n을 넘지 않는다.
   */
  hist.equiDepth = function (values, buckets = 10) {
    const xs = S.sorted((values || []).filter(Number.isFinite)), n = xs.length;
    if (!n) return { kind: "equi-depth", n: 0, min: 0, max: 0, buckets: [] };
    const b = Math.min(n, Math.max(1, Math.floor(buckets) || 1));
    const bs = S.range(b, (i) => { const s = Math.floor((i * n) / b), e = Math.floor(((i + 1) * n) / b), part = xs.slice(s, e); return { lo: part[0], hi: part[part.length - 1], count: part.length, ndv: new Set(part).size }; });
    return { kind: "equi-depth", n, min: xs[0], max: xs[n - 1], buckets: bs };
  };
  /**
   * 히스토그램으로 행 수 추정: DB.hist.estimate(h, op, v, v2) → 추정 행 수(0~n, 소수일 수 있다)
   *   구간 안은 균등하다고 본다:
   *   "=": v를 품는 구간마다 count/ndv(구간 안 고유값이 같은 빈도라고 봄)의 합
   *   "<": 구간마다 v ≤ lo면 0, v > hi면 count, 그 사이면 count·(v−lo)/(hi−lo)(연속 값처럼 비례)
   *   "<=" = "<" + "=", ">" = n − "<=", ">=" = n − "<", "between" v..v2(양 끝 포함) = "<="(v2) − "<"(v), "!="·"<>" = n − "="
   *   선택도는 결과 / h.n.
   */
  hist.estimate = function (h, op, v, v2) {
    if (!h || !h.n || !h.buckets || !h.buckets.length) return 0;
    const n = h.n, last = h.buckets.length - 1, half = h.kind === "equi-width";
    const lt = (x) => { let s = 0; for (const b of h.buckets) { if (x <= b.lo) continue; if (x > b.hi || (half && x >= b.hi && b !== h.buckets[last])) s += b.count; else if (b.hi > b.lo) s += (b.count * (x - b.lo)) / (b.hi - b.lo); } return s; };
    const eq = (x) => { let s = 0; h.buckets.forEach((b, i) => { const inside = half && i < last ? x >= b.lo && x < b.hi : x >= b.lo && x <= b.hi; if (inside) s += b.count / Math.max(1, b.ndv); }); return s; };
    const c = (x) => clamp(x, 0, n), le = (x) => c(lt(x) + eq(x));
    switch (op) {
      case "=": return c(eq(v));
      case "!=": case "<>": return c(n - eq(v));
      case "<": return c(lt(v));
      case "<=": return le(v);
      case ">": return c(n - le(v));
      case ">=": return c(n - lt(v));
      case "between": return c(le(v2) - lt(v));
      default: throw new Error(`알 수 없는 비교: ${op}`);
    }
  };
  /** 실제 행 수(히스토그램과 비교용): DB.hist.count(values, op, v, v2) — 연산은 estimate와 같다 */
  hist.count = function (values, op, v, v2) {
    const f = { "=": (x) => x === v, "!=": (x) => x !== v, "<>": (x) => x !== v, "<": (x) => x < v, "<=": (x) => x <= v, ">": (x) => x > v, ">=": (x) => x >= v, between: (x) => x >= v && x <= v2 }[op];
    if (!f) throw new Error(`알 수 없는 비교: ${op}`);
    return (values || []).filter((x) => Number.isFinite(x) && f(x)).length;
  };
  S.hist = hist;

  /**
   * 통계만으로 하는 선택도 추정(균등 분포·독립 가정, 셀린저 1979식). 모두 0~1.
   *   DB.est.eq(ndv) = 1/ndv (ndv ≤ 0이면 0)
   *   DB.est.lt(v, min, max) = (v−min)/(max−min) · DB.est.gt(v, min, max) = (max−v)/(max−min) · DB.est.between(a, b, min, max) = (b−a)/(max−min)
   *     (0~1로 자른다. max = min이면 조건이 그 한 값을 품으면 1, 아니면 0. <와 <=를 구별하지 않는다)
   *   DB.est.and(s1, s2, …) = 곱 · DB.est.or(…) = 1 − Π(1−sᵢ) · DB.est.not(s) = 1 − s
   *   DB.est.selectivity(pred, stats): pred = {col, op:"="|"!="|"<"|"<="|">"|">="|"between", v, v2} | {and:[…]} | {or:[…]} | {not: pred},
   *     stats = {열: {ndv, min, max}} (pred 안에 ndv·min·max를 직접 써도 된다)
   *   DB.est.joinSize(nR, nS, ndvR, ndvS) = nR·nS / max(ndvR, ndvS)  (동등 조인 결과 행 수; ndv가 모두 0이면 0)
   */
  const est = {};
  est.eq = (ndv) => (ndv > 0 ? 1 / ndv : 0);
  est.lt = (v, min, max) => (max > min ? clamp((v - min) / (max - min), 0, 1) : v > min ? 1 : 0);
  est.gt = (v, min, max) => (max > min ? clamp((max - v) / (max - min), 0, 1) : v < min ? 1 : 0);
  est.between = (a, b, min, max) => (max > min ? clamp((Math.min(b, max) - Math.max(a, min)) / (max - min), 0, 1) : a <= min && min <= b ? 1 : 0);
  est.and = (...s) => s.reduce((p, x) => p * x, 1);
  est.or = (...s) => 1 - s.reduce((p, x) => p * (1 - x), 1);
  est.not = (s) => 1 - s;
  est.selectivity = function (pred, stats = {}) {
    if (!pred) return 1;
    if (pred.and) return est.and(...pred.and.map((p) => est.selectivity(p, stats)));
    if (pred.or) return est.or(...pred.or.map((p) => est.selectivity(p, stats)));
    if (pred.not) return est.not(est.selectivity(pred.not, stats));
    const st = Object.assign({}, stats[pred.col] || {}, pred), mn = st.min, mx = st.max;
    switch (pred.op) {
      case "=": return est.eq(st.ndv);
      case "!=": case "<>": return st.ndv > 0 ? 1 - est.eq(st.ndv) : 0;
      case "<": case "<=": return est.lt(pred.v, mn, mx);
      case ">": case ">=": return est.gt(pred.v, mn, mx);
      case "between": return est.between(pred.v, pred.v2, mn, mx);
      default: throw new Error(`알 수 없는 비교: ${pred.op}`);
    }
  };
  est.joinSize = function (nR, nS, ndvR, ndvS) { const d = Math.max(ndvR || 0, ndvS || 0); return d > 0 ? (nR * nS) / d : 0; };
  S.est = est;

  /* ==========================================================================
     조인 순서(14장)
     ========================================================================== */
  /**
   * 셀린저식 동적 계획법: DB.joinOrder(relations, preds, {leftDeep, costFn}) (릴레이션 12개까지)
   *   relations: [{name, rows}], preds: [{a, b, sel}](a, b는 이름, 동등 조인 선택도). 부분집합의 크기 = Π rows × Π(양 끝이 모두 들어간 sel).
   *   비용 C_out(기본): 모든 조인 결과(마지막 결과 포함)의 행 수 합. 기준 릴레이션 비용 0.
   *   costFn({left, right, leftRows, rightRows, rows})이 있으면 조인 하나의 비용으로 쓴다(총비용 = 왼쪽 + 오른쪽 + 이것).
   *   leftDeep(기본 true): 크기 k 집합 = (k−1 집합의 최선) ⋈ 릴레이션 하나. false면 모든 두 부분으로 나누기(덤불 트리, 양쪽 순서 모두).
   *   동률이면 먼저 본 것을 고른다(왼쪽 깊은 트리는 오른쪽에 붙이는 릴레이션 번호가 큰 것부터 보므로 동률이면 입력 순서에 가까운 계획). 곱집합(조건 없는 조인)도 후보에 넣는다.
   * → { best: {tree, plan:"((A ⋈ B) ⋈ C)", order?(왼쪽 깊은 순서), cost, rows}, table:[{set, rows, cost, plan, considered}](크기·번호 순, 한 단계씩 보기용),
   *     countPlans(비교한 후보 수) }   빈 입력이면 best: null
   */
  S.joinOrder = function (relations, preds = [], opts = {}) {
    const rels = relations || [], n = rels.length;
    if (!n) return { best: null, table: [], countPlans: 0 };
    if (n > 12) throw new Error("릴레이션이 12개를 넘으면 동적 계획법을 돌리지 않는다");
    const leftDeep = opts.leftDeep !== false, costFn = opts.costFn || null, at = new Map(rels.map((r, i) => [r.name, i]));
    const P = (preds || []).filter((p) => at.has(p.a) && at.has(p.b)).map((p) => ({ m: (1 << at.get(p.a)) | (1 << at.get(p.b)), sel: +p.sel }));
    const size = (mask) => { let s = 1; for (let i = 0; i < n; i++) if (mask & (1 << i)) s *= Math.max(0, +rels[i].rows || 0); for (const p of P) if ((p.m & mask) === p.m) s *= p.sel; return s; };
    const best = new Array(1 << n), jc = (L, R, rows) => (costFn ? costFn({ left: L, right: R, leftRows: L.rows, rightRows: R.rows, rows }) : rows);
    let count = 0;
    for (let i = 0; i < n; i++) best[1 << i] = { mask: 1 << i, rows: size(1 << i), cost: 0, tree: rels[i].name, plan: rels[i].name, order: [rels[i].name], considered: 0 };
    const all = subsetsBySize(n);
    for (const mask of all) {
      if (popc(mask) < 2) continue;
      const rows = size(mask);
      let b = null, considered = 0;
      const tryPlan = (L, R) => {
        considered++;
        const c = L.cost + R.cost + jc(L, R, rows);
        if (!b || c < b.cost - 1e-9 * Math.max(1, Math.abs(b.cost))) b = { mask, rows, cost: c, tree: { left: L.tree, right: R.tree }, plan: `(${L.plan} ⋈ ${R.plan})`, order: leftDeep ? L.order.concat(R.order) : null };
      };
      if (leftDeep) { for (let i = n - 1; i >= 0; i--) if (mask & (1 << i)) tryPlan(best[mask ^ (1 << i)], best[1 << i]); }
      else for (let s = (mask - 1) & mask; s > 0; s = (s - 1) & mask) tryPlan(best[s], best[mask ^ s]);
      b.considered = considered;
      best[mask] = b;
      count += considered;
    }
    const names = (mask) => rels.filter((_, i) => mask & (1 << i)).map((r) => r.name);
    const table = all.map((mask) => ({ set: names(mask), rows: best[mask].rows, cost: best[mask].cost, plan: best[mask].plan, considered: best[mask].considered }));
    const f = best[(1 << n) - 1], out = { tree: f.tree, plan: f.plan, cost: f.cost, rows: f.rows };
    if (leftDeep) out.order = f.order;
    return { best: out, table, countPlans: count };
  };
  /** 조인 트리 수: "leftdeep" → n!(순서), "bushy" → (2n−2)!/(n−1)!(모양 × 순서). n ≤ 0이면 0 */
  S.countJoinTrees = function (n, kind = "leftdeep") {
    n = Math.floor(n) || 0;
    if (n <= 0) return 0;
    let r = 1;
    if (kind === "bushy") for (let k = n; k <= 2 * n - 2; k++) r *= k;
    else for (let k = 2; k <= n; k++) r *= k;
    return r;
  };

  return S;
});
