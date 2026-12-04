/* ==========================================================================
   AlgoBook 계산 — 전역 객체 AL (Node에서는 scripts/lib/algo.cjs로 불러온다)
   여러 장의 시뮬레이터와 본문 예제 검사(scripts/*.cjs)가 이 파일 하나를 함께 쓴다.
   모든 무작위는 AL.rng(seed)에서만 나온다. 같은 시드는 항상 같은 결과를 낸다.
   한 장에서만 쓰는 계산은 그 장의 스크립트에 둔다(CONTRIBUTING.md).
   Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.AL = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const S = {};

  /* ------------------------------------------------------------ 난수 */
  /**
   * 시드가 있는 난수 생성기(sfc32, 시드는 splitmix32로 섞는다). StatBook의 Stats.rng, OSBook의 OS.rng와 같다.
   *   const r = AL.rng(7);  r() → [0,1)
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
  /** 위첨자: AL.sup(12) → "¹²" */
  S.sup = (n) => String(n).split("").map((c) => SUP[c] || c).join("");
  /**
   * 아주 큰 수를 읽기 쉽게: AL.big(1234) → "1,234", AL.big(3.2e15) → "3.2×10¹⁵". 1e9 미만은 쉼표, 그 이상은 지수.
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
  /** 초 → 읽기 쉬운 시간: AL.dur(0.0000034) → "3.4 µs", AL.dur(7200) → "2시간", AL.dur(3e9) → "95년" */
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
  /** 성장 함수들: 이름 → f(n). 2장의 성장률 비교와 여러 장의 참고 곡선이 함께 쓴다 */
  S.growth = {
    "1": () => 1,
    "log n": (n) => Math.max(1, S.log2(n)),
    "√n": (n) => Math.sqrt(n),
    "n": (n) => n,
    "n log n": (n) => n * Math.max(1, S.log2(n)),
    "n²": (n) => n * n,
    "n³": (n) => n * n * n,
    "2ⁿ": (n) => Math.pow(2, n),
    "n!": (n) => S.factorial(n),
  };
  S.factorial = (n) => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; };
  S.binom = (n, k) => { if (k < 0 || k > n) return 0; k = Math.min(k, n - k); let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return Math.round(r); };

  /* ------------------------------------------------------------ 배열 만들기 */
  /**
   * 정렬·탐색 실험용 배열. AL.makeArray(n, kind, seed, {max})
   *   kind: "random"(1..max 균등) · "perm"(1..n의 순열) · "sorted" · "reversed" · "nearly"(정렬 뒤 n/20쌍을 바꿈)
   *         "few"(서로 다른 값 4개) · "organ"(올라갔다 내려감) · "sawtooth"(정렬된 묶음 4개)
   *   max 기본값은 n(값의 범위). 같은 시드면 같은 배열.
   */
  S.makeArray = function (n, kind = "random", seed = 1, opts = {}) {
    const r = S.rng(seed), max = opts.max || Math.max(n, 1);
    const perm = () => r.shuffle(S.range(n, (i) => i + 1));
    switch (kind) {
      case "perm": return perm();
      case "sorted": return S.range(n, (i) => i + 1);
      case "reversed": return S.range(n, (i) => n - i);
      case "nearly": { const a = S.range(n, (i) => i + 1); if (n < 2) return a; for (let k = 0; k < Math.max(1, Math.round(n / 20)); k++) { const i = r.int(n), j = Math.min(n - 1, i + 1 + r.int(3)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
      case "few": return S.range(n, () => 1 + r.int(4)).map((v) => Math.round((v * max) / 4));
      case "organ": return S.range(n, (i) => (i < n / 2 ? 2 * i + 1 : 2 * (n - i)));
      case "sawtooth": { const k = Math.max(1, Math.ceil(n / 4)); return S.range(n, (i) => 1 + (i % k) * Math.max(1, Math.floor(max / k))); }
      default: return S.range(n, () => 1 + r.int(max));
    }
  };
  /** 역순쌍(i < j, a[i] > a[j]) 개수. 병합으로 O(n log n) */
  S.inversions = function (arr) {
    const a = arr.map(val), tmp = new Array(a.length);
    const go = (lo, hi) => {
      if (hi - lo < 2) return 0;
      const mid = (lo + hi) >> 1; let c = go(lo, mid) + go(mid, hi), i = lo, j = mid, k = lo;
      while (i < mid && j < hi) { if (a[j] < a[i]) { c += mid - i; tmp[k++] = a[j++]; } else tmp[k++] = a[i++]; }
      while (i < mid) tmp[k++] = a[i++];
      while (j < hi) tmp[k++] = a[j++];
      for (let t = lo; t < hi; t++) a[t] = tmp[t];
      return c;
    };
    return go(0, a.length);
  };
  S.isSorted = (a) => { for (let i = 1; i < a.length; i++) if (val(a[i - 1]) > val(a[i])) return false; return true; };
  /** 원소는 수이거나 {v: 값, …} 객체다. 객체면 v로 비교한다(안정성 실험용) */
  function val(x) { return typeof x === "object" && x !== null ? x.v : x; }
  S.val = val;

  /* ------------------------------------------------------------ 정렬 추적 */
  /**
   * 정렬을 실제로 실행하며 연산을 기록한다. AL.sortTrace(arr, algo, opts) → {ops, cmp, swaps, writes, out, maxDepth}
   *   algo: "selection" · "insertion" · "bubble" · "shell" · "merge" · "quick" · "heap" · "counting" · "radix"
   *   ops(재생용 기록, 원래 배열의 복사본에 차례로 적용하면 정렬된다):
   *     ["c", i, j]  a[i]와 a[j]를 비교(병합 정렬에서는 보조 배열에 복사해 둔 원래 위치 i, j의 값을 비교한다)
   *     ["s", i, j]  a[i]와 a[j]를 맞바꿈
   *     ["w", i, x]  a[i]에 x를 씀(병합·계수·기수 정렬)
   *     ["r", lo, hi] 지금 다루는 구간 [lo, hi] (표시용)
   *     ["p", i]     피벗 위치(퀵 정렬) · ["d", i] i가 제자리에 확정됨(표시용) · ["g", gap] 셸 정렬의 간격 · ["k", digit] 기수 정렬의 자리
   *   cmp 비교 수, swaps 교환 수, writes 쓰기 수(교환 하나는 쓰기 둘로 세지 않는다), maxDepth 재귀 깊이(병합·퀵)
   *   opts: pivot "last"|"first"|"middle"|"random"|"median3" (퀵, 기본 "last"), scheme "lomuto"|"hoare"(기본 "lomuto"), seed,
   *         cutoff k: 길이 k 이하 구간은 삽입 정렬로(병합·퀵, 기본 0), gaps "shell"|"knuth"|"ciura"(셸, 기본 "knuth"),
   *         base(기수, 기본 10), early true면 버블 정렬이 교환 없는 패스에서 멈춘다(기본 true), record false면 ops를 남기지 않는다(큰 n의 횟수만 셀 때)
   *   삽입 정렬은 이웃 교환으로 구현한다. 그래서 교환 수 = 역순쌍 수다.
   */
  S.sortTrace = function (input, algo, opts = {}) {
    const a = input.slice(), n = a.length, rec = opts.record !== false, ops = [];
    let cmp = 0, swaps = 0, writes = 0, depth = 0, maxDepth = 0;
    const r = S.rng(opts.seed == null ? 1 : opts.seed);
    const push = rec ? (o) => ops.push(o) : () => {};
    const gt = (i, j) => { cmp++; push(["c", i, j]); return val(a[i]) > val(a[j]); };
    const sw = (i, j) => { if (i === j) return; swaps++; push(["s", i, j]); const t = a[i]; a[i] = a[j]; a[j] = t; };
    const wr = (i, x) => { writes++; push(["w", i, x]); a[i] = x; };
    const insertion = (lo, hi) => { for (let i = lo + 1; i <= hi; i++) for (let j = i; j > lo && gt(j - 1, j); j--) sw(j - 1, j); };
    const cutoff = opts.cutoff || 0;
    switch (algo) {
      case "selection":
        for (let i = 0; i < n - 1; i++) { let m = i; for (let j = i + 1; j < n; j++) if (gt(m, j)) m = j; sw(i, m); push(["d", i]); }
        if (n) push(["d", n - 1]);
        break;
      case "insertion": insertion(0, n - 1); break;
      case "bubble": {
        const early = opts.early !== false;
        for (let end = n - 1; end > 0; end--) { let any = false; for (let j = 0; j < end; j++) if (gt(j, j + 1)) { sw(j, j + 1); any = true; } push(["d", end]); if (early && !any) { for (let k = end - 1; k >= 0; k--) push(["d", k]); break; } }
        break;
      }
      case "shell": {
        const g = S.shellGaps(n, opts.gaps || "knuth");
        g.forEach((gap) => { push(["g", gap]); for (let i = gap; i < n; i++) for (let j = i; j >= gap && gt(j - gap, j); j -= gap) sw(j - gap, j); });
        break;
      }
      case "merge": {
        const aux = new Array(n);
        const sort = (lo, hi) => {
          if (hi <= lo) return;
          depth++; maxDepth = Math.max(maxDepth, depth); push(["r", lo, hi]);
          if (hi - lo + 1 <= cutoff) { insertion(lo, hi); depth--; return; }
          const mid = (lo + hi) >> 1; sort(lo, mid); sort(mid + 1, hi);
          for (let k = lo; k <= hi; k++) aux[k] = a[k];
          let i = lo, j = mid + 1;
          for (let k = lo; k <= hi; k++) {
            if (i > mid) wr(k, aux[j++]);
            else if (j > hi) wr(k, aux[i++]);
            else { cmp++; push(["c", i, j]); if (val(aux[j]) < val(aux[i])) wr(k, aux[j++]); else wr(k, aux[i++]); }
          }
          depth--;
        };
        sort(0, n - 1);
        break;
      }
      case "quick": {
        const piv = opts.pivot || "last", scheme = opts.scheme || "lomuto";
        const choose = (lo, hi) => {
          if (piv === "first") return lo;
          if (piv === "middle") return (lo + hi) >> 1;
          if (piv === "random") return lo + r.int(hi - lo + 1);
          if (piv === "median3" && hi - lo >= 2) { const m = (lo + hi) >> 1; if (gt(lo, m)) sw(lo, m); if (gt(m, hi)) sw(m, hi); if (gt(lo, m)) sw(lo, m); return m; }
          return hi;
        };
        const sort = (lo, hi) => {
          if (hi <= lo) { if (hi === lo) push(["d", lo]); return; }
          depth++; maxDepth = Math.max(maxDepth, depth); push(["r", lo, hi]);
          if (hi - lo + 1 <= cutoff) { insertion(lo, hi); for (let k = lo; k <= hi; k++) push(["d", k]); depth--; return; }
          if (scheme === "hoare") {
            const p = choose(lo, hi); sw(p, lo); push(["p", lo]);
            let i = lo - 1, j = hi + 1;
            const pv = a[lo];
            for (;;) {
              do { i++; cmp++; push(["c", i, lo]); } while (val(a[i]) < val(pv));
              do { j--; cmp++; push(["c", j, lo]); } while (val(a[j]) > val(pv));
              if (i >= j) break;
              sw(i, j);
            }
            sort(lo, j); sort(j + 1, hi);
          } else {
            const p = choose(lo, hi); sw(p, hi); push(["p", hi]);
            let i = lo;
            for (let j = lo; j < hi; j++) if (gt(hi, j)) { sw(i, j); i++; }
            sw(i, hi); push(["d", i]);
            sort(lo, i - 1); sort(i + 1, hi);
          }
          depth--;
        };
        sort(0, n - 1);
        break;
      }
      case "heap": {
        const down = (i, size) => { for (;;) { const l = 2 * i + 1, rr = l + 1; let m = i; if (l < size && gt(l, m)) m = l; if (rr < size && gt(rr, m)) m = rr; if (m === i) return; sw(i, m); i = m; } };
        for (let i = (n >> 1) - 1; i >= 0; i--) down(i, n);
        for (let end = n - 1; end > 0; end--) { sw(0, end); push(["d", end]); down(0, end); }
        if (n) push(["d", 0]);
        break;
      }
      case "counting": {
        const vs = a.map(val), lo = Math.min(...vs), hi = Math.max(...vs), cnt = new Array(hi - lo + 1).fill(0);
        vs.forEach((v) => cnt[v - lo]++);
        for (let k = 1; k < cnt.length; k++) cnt[k] += cnt[k - 1];
        const out = new Array(n);
        for (let i = n - 1; i >= 0; i--) out[--cnt[vs[i] - lo]] = a[i];
        out.forEach((x, i) => wr(i, x));
        break;
      }
      case "radix": {
        const base = opts.base || 10, mx = n ? Math.max(...a.map(val)) : 0;
        for (let e = 1; Math.floor(mx / e) > 0; e *= base) {
          push(["k", e]);
          const cnt = new Array(base).fill(0), dig = a.map((x) => Math.floor(val(x) / e) % base);
          dig.forEach((d) => cnt[d]++);
          for (let k = 1; k < base; k++) cnt[k] += cnt[k - 1];
          const out = new Array(n);
          for (let i = n - 1; i >= 0; i--) out[--cnt[dig[i]]] = a[i];
          out.forEach((x, i) => wr(i, x));
        }
        break;
      }
      default: throw new Error("unknown sort " + algo);
    }
    return { ops, cmp, swaps, writes, out: a, maxDepth };
  };
  /** 셸 정렬 간격(큰 것부터). "shell": n/2, n/4, …, 1 · "knuth": 1, 4, 13, 40, … (h < n/3인 동안 h = 3h+1로 키운 값에서 시작, 세지윅의 교재와 같다) · "ciura": 1, 4, 10, 23, 57, 132, 301, 701, 이후 ×2.25 */
  S.shellGaps = function (n, kind = "knuth") {
    const g = [];
    if (kind === "shell") { for (let h = Math.floor(n / 2); h >= 1; h = Math.floor(h / 2)) g.push(h); return g.length ? g : [1]; }
    if (kind === "ciura") { const c = [1, 4, 10, 23, 57, 132, 301, 701]; while (c[c.length - 1] * 2.25 < n) c.push(Math.floor(c[c.length - 1] * 2.25)); return c.filter((h) => h < n || h === 1).reverse(); }
    let h = 1; while (h < n / 3) h = 3 * h + 1;
    for (; h >= 1; h = (h - 1) / 3) g.push(h);
    return g;
  };
  /** 기록을 k번째 연산까지 적용한 배열(정렬 애니메이션용). 상태 객체 {a, sorted:Set, range, pivot, last}를 돌려준다 */
  S.replay = function (input, ops, k) {
    const a = input.slice(), done = new Set(); let range = null, pivot = null, last = null, gap = null, digit = null;
    for (let t = 0; t < Math.min(k, ops.length); t++) {
      const o = ops[t]; last = o;
      if (o[0] === "s") { const x = a[o[1]]; a[o[1]] = a[o[2]]; a[o[2]] = x; }
      else if (o[0] === "w") a[o[1]] = o[2];
      else if (o[0] === "r") { range = [o[1], o[2]]; pivot = null; }
      else if (o[0] === "p") pivot = o[1];
      else if (o[0] === "d") done.add(o[1]);
      else if (o[0] === "g") gap = o[1];
      else if (o[0] === "k") digit = o[1];
    }
    return { a, sorted: done, range, pivot, last, gap, digit };
  };

  /* ------------------------------------------------------------ 이분 탐색 */
  /**
   * 정렬된 배열에서 x 이상인 첫 위치(lower_bound). 없으면 a.length. 반값 구간 [lo, hi)를 쓴다.
   * → {idx, steps:[{lo, hi, mid, go:"left"|"right"}]}. upper=true면 x보다 큰 첫 위치(upper_bound).
   */
  S.lowerBound = function (a, x, upper = false) {
    let lo = 0, hi = a.length; const steps = [];
    while (lo < hi) {
      const mid = (lo + hi) >>> 1, v = val(a[mid]), right = upper ? v <= x : v < x;
      steps.push({ lo, hi, mid, go: right ? "right" : "left" });
      if (right) lo = mid + 1; else hi = mid;
    }
    return { idx: lo, steps };
  };

  /* ------------------------------------------------------------ 우선순위 큐와 서로소 집합 */
  /**
   * 이진 힙 우선순위 큐. 기본은 최소 힙. const q = AL.PQ((x, y) => x.d - y.d)
   *   q.push(x) · q.pop() → 가장 작은 것(비면 undefined) · q.peek() · q.size() · q.data(배열 그대로, 0번이 루트)
   *   q.stats {push, pop, swaps}
   */
  S.PQ = function (cmp = (x, y) => x - y) {
    const h = [], stats = { push: 0, pop: 0, swaps: 0 };
    const swap = (i, j) => { const t = h[i]; h[i] = h[j]; h[j] = t; stats.swaps++; };
    return {
      stats,
      size: () => h.length,
      data: () => h,
      peek: () => h[0],
      push(x) { stats.push++; h.push(x); let i = h.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (cmp(h[i], h[p]) >= 0) break; swap(i, p); i = p; } },
      pop() {
        if (!h.length) return undefined;
        stats.pop++; const top = h[0], last = h.pop();
        if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, rr = l + 1; let m = i; if (l < h.length && cmp(h[l], h[m]) < 0) m = l; if (rr < h.length && cmp(h[rr], h[m]) < 0) m = rr; if (m === i) break; swap(i, m); i = m; } }
        return top;
      },
    };
  };
  /**
   * 서로소 집합(유니온-파인드). const uf = AL.UF(n, {rank: true, compress: true})
   *   uf.find(x) · uf.union(x, y) → 합쳤으면 true · uf.same(x, y) · uf.parent · uf.size · uf.sets() 집합 수 · uf.steps 부모를 따라 올라간 횟수 누계
   *   rank false면 항상 y의 루트 밑에 x의 루트를 붙인다(나쁜 경우를 보이기 위한 단순한 합치기). 랭크 대신 크기로 합친다.
   */
  S.UF = function (n, opts = {}) {
    const parent = S.range(n), size = new Array(n).fill(1), byRank = opts.rank !== false, compress = opts.compress !== false;
    let sets = n;
    const uf = {
      parent, size, steps: 0,
      find(x) {
        let r = x; while (parent[r] !== r) { r = parent[r]; uf.steps++; }
        if (compress) while (parent[x] !== r) { const nx = parent[x]; parent[x] = r; x = nx; }
        return r;
      },
      union(x, y) {
        let a = uf.find(x), b = uf.find(y); if (a === b) return false;
        if (byRank && size[a] > size[b]) { const t = a; a = b; b = t; }
        parent[a] = b; size[b] += size[a]; sets--; return true;
      },
      same: (x, y) => uf.find(x) === uf.find(y),
      sets: () => sets,
    };
    return uf;
  };

  /* ------------------------------------------------------------ 그래프 */
  /*
   * 그래프는 {n, edges:[[u, v, w], …], directed, xy?:[[x, y], …]}로 쓴다. 점 번호는 0..n−1, w가 없으면 1.
   * AL.adj(g) → 점마다 [{to, w, id}] (id는 edges의 번호). 무방향이면 양쪽에 넣는다. 이웃 순서는 edges 순서를 따른다.
   */
  S.adj = function (g) {
    const L = S.range(g.n, () => []);
    g.edges.forEach(([u, v, w], id) => { L[u].push({ to: v, w: w == null ? 1 : w, id }); if (!g.directed) L[v].push({ to: u, w: w == null ? 1 : w, id }); });
    return L;
  };
  /**
   * 무작위 평면 그래프 비슷한 도로망: 단위 정사각형에 점 n개를 (최소 간격을 두고) 뿌리고, 각 점을 가까운 k개와 잇는다(무방향).
   * 연결되지 않은 덩어리는 가장 가까운 두 점을 이어 붙인다. 가중치는 거리 × scale을 반올림한 정수(최소 1).
   * AL.geoGraph(n, seed, {k: 3, scale: 100, directed: false}) → {n, edges, xy, directed}
   */
  S.geoGraph = function (n, seed = 1, opts = {}) {
    const r = S.rng(seed), k = opts.k || 3, scale = opts.scale || 100, xy = [];
    const minD = 0.6 / Math.sqrt(Math.max(n, 1));
    for (let tries = 0; xy.length < n && tries < n * 400; tries++) {
      const p = [0.04 + 0.92 * r(), 0.06 + 0.88 * r()];
      if (xy.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) >= minD)) xy.push(p);
    }
    while (xy.length < n) xy.push([0.04 + 0.92 * r(), 0.06 + 0.88 * r()]);
    const D = (i, j) => Math.hypot(xy[i][0] - xy[j][0], xy[i][1] - xy[j][1]), key = new Set(), edges = [];
    const add = (i, j) => { const kk = i < j ? i + "," + j : j + "," + i; if (i === j || key.has(kk)) return; key.add(kk); edges.push([Math.min(i, j), Math.max(i, j), Math.max(1, Math.round(D(i, j) * scale))]); };
    for (let i = 0; i < n; i++) S.range(n).filter((j) => j !== i).sort((p, q) => D(i, p) - D(i, q)).slice(0, k).forEach((j) => add(i, j));
    const uf = S.UF(n); edges.forEach(([u, v]) => uf.union(u, v));
    while (uf.sets() > 1) {
      let best = null;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!uf.same(i, j) && (!best || D(i, j) < best[2])) best = [i, j, D(i, j)];
      add(best[0], best[1]); uf.union(best[0], best[1]);
    }
    edges.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    return { n, edges, xy, directed: !!opts.directed };
  };
  /** 경로 복원: parent 배열에서 t까지의 경로 [s, …, t]. 닿지 못했으면 [] */
  S.path = function (parent, t) {
    const p = []; let v = t, guard = 0;
    while (v != null && v !== -1 && guard++ <= parent.length) { p.push(v); v = parent[v]; }
    p.reverse();
    return parent.source == null || p[0] === parent.source ? p : [];
  };
  /**
   * 너비 우선 탐색. AL.bfs(g, s) → {dist(간선 수, 못 닿으면 Infinity), parent, order(방문 순서), trace}
   *   trace: ["visit", u] 큐에서 꺼냄 · ["edge", u, v, found] u의 이웃 v를 봄(found: 처음 발견)
   */
  S.bfs = function (g, s) {
    const L = S.adj(g), dist = new Array(g.n).fill(Infinity), parent = new Array(g.n).fill(-1), order = [], trace = [];
    parent.source = s; dist[s] = 0; const q = [s]; let head = 0;
    while (head < q.length) {
      const u = q[head++]; order.push(u); trace.push(["visit", u]);
      L[u].forEach(({ to }) => { const f = dist[to] === Infinity; trace.push(["edge", u, to, f]); if (f) { dist[to] = dist[u] + 1; parent[to] = u; q.push(to); } });
    }
    return { dist, parent, order, trace };
  };
  /**
   * 깊이 우선 탐색(재귀와 같은 순서를 명시적 스택으로). AL.dfs(g, s, {all}) → {pre, post(시각), parent, order, trace, back(뒤로 가는 간선 목록)}
   *   all=true면 s에서 닿지 않는 점도 번호 순으로 새로 시작한다. trace: ["enter", u] · ["edge", u, v, kind("tree"|"back"|"forward"|"cross"|"seen")] · ["leave", u]
   *   무방향 그래프에서 부모로 돌아가는 간선은 "seen"으로 표시하고 back에 넣지 않는다.
   */
  S.dfs = function (g, s = 0, opts = {}) {
    const L = S.adj(g), n = g.n, pre = new Array(n).fill(-1), post = new Array(n).fill(-1), parent = new Array(n).fill(-1), order = [], trace = [], back = [];
    let clock = 0;
    const visit = (root) => {
      const stack = [[root, 0, -1]]; pre[root] = clock++; order.push(root); trace.push(["enter", root]);
      while (stack.length) {
        const top = stack[stack.length - 1], [u, i, pe] = top;
        if (i < L[u].length) {
          top[1]++;
          const { to: v, id } = L[u][i];
          if (pre[v] === -1) { parent[v] = u; trace.push(["edge", u, v, "tree"]); pre[v] = clock++; order.push(v); trace.push(["enter", v]); stack.push([v, 0, id]); }
          else if (!g.directed && id === pe) trace.push(["edge", u, v, "seen"]);
          else if (post[v] === -1) { trace.push(["edge", u, v, "back"]); back.push([u, v]); }
          else if (g.directed) trace.push(["edge", u, v, pre[v] > pre[u] ? "forward" : "cross"]);
          else trace.push(["edge", u, v, "seen"]);
        } else { post[u] = clock++; trace.push(["leave", u]); stack.pop(); }
      }
    };
    visit(s);
    if (opts.all) for (let v = 0; v < n; v++) if (pre[v] === -1) visit(v);
    return { pre, post, parent, order, trace, back };
  };
  /**
   * 다익스트라(이진 힙, 지연 삭제). 가중치는 0 이상이어야 한다. AL.dijkstra(g, s, {target}) → {dist, parent, settled(확정 순서), relax(완화 시도), improved(성공), pushes, trace}
   *   target을 주면 그 점을 확정하는 순간 멈춘다. trace: ["settle", u, d] · ["relax", u, v, nd, ok]
   */
  S.dijkstra = function (g, s, opts = {}) {
    const L = S.adj(g), dist = new Array(g.n).fill(Infinity), parent = new Array(g.n).fill(-1), done = new Array(g.n).fill(false), settled = [], trace = [];
    parent.source = s; dist[s] = 0; let relax = 0, improved = 0;
    const q = S.PQ((x, y) => x[0] - y[0] || x[1] - y[1]); q.push([0, s]);
    while (q.size()) {
      const [d, u] = q.pop(); if (done[u]) continue;
      done[u] = true; settled.push(u); trace.push(["settle", u, d]);
      if (u === opts.target) break;
      L[u].forEach(({ to, w }) => { if (done[to]) return; relax++; const nd = d + w, ok = nd < dist[to]; trace.push(["relax", u, to, nd, ok]); if (ok) { improved++; dist[to] = nd; parent[to] = u; q.push([nd, to]); } });
    }
    return { dist, parent, settled, relax, improved, pushes: q.stats.push, trace };
  };
  /**
   * 벨만-포드. AL.bellmanFord(g, s) → {dist, parent, rounds(실제로 돈 라운드 수), relax, negCycle(true/false), cycle(음수 사이클 점들 또는 null)}
   *   한 라운드에서 아무것도 바뀌지 않으면 일찍 멈춘다. n번째 라운드에서도 바뀌면 음수 사이클이 있다.
   */
  S.bellmanFord = function (g, s) {
    const n = g.n, E = g.directed ? g.edges : g.edges.concat(g.edges.map(([u, v, w]) => [v, u, w]));
    const dist = new Array(n).fill(Infinity), parent = new Array(n).fill(-1); parent.source = s; dist[s] = 0;
    let rounds = 0, relax = 0, last = -1;
    for (let k = 0; k < n; k++) {
      rounds++; last = -1;
      for (const [u, v, w0] of E) { const w = w0 == null ? 1 : w0; if (dist[u] === Infinity) continue; relax++; if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; parent[v] = u; last = v; } }
      if (last === -1) break;
    }
    let cycle = null;
    if (last !== -1) { let v = last; for (let i = 0; i < n; i++) v = parent[v]; cycle = [v]; for (let x = parent[v]; x !== v; x = parent[x]) cycle.push(x); cycle.reverse(); }
    return { dist, parent, rounds, relax, negCycle: last !== -1, cycle };
  };
  /** 플로이드-워셜. AL.floyd(g) → {dist(n×n, 없으면 Infinity), next(경로 복원용), negCycle} */
  S.floyd = function (g) {
    const n = g.n, d = S.range(n, (i) => S.range(n, (j) => (i === j ? 0 : Infinity))), nx = S.range(n, () => new Array(n).fill(-1));
    const add = (u, v, w) => { if (w < d[u][v]) { d[u][v] = w; nx[u][v] = v; } };
    g.edges.forEach(([u, v, w]) => { add(u, v, w == null ? 1 : w); if (!g.directed) add(v, u, w == null ? 1 : w); });
    for (let i = 0; i < n; i++) nx[i][i] = i;
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { if (d[i][k] === Infinity) continue; for (let j = 0; j < n; j++) if (d[i][k] + d[k][j] < d[i][j]) { d[i][j] = d[i][k] + d[k][j]; nx[i][j] = nx[i][k]; } }
    return { dist: d, next: nx, negCycle: S.range(n).some((i) => d[i][i] < 0) };
  };
  /** 위상 정렬(칸 알고리즘, 진입 차수 0인 점 중 번호가 작은 것부터). 방향 그래프. → {order, ok(사이클이 없으면 true), indeg(처음 진입 차수)} */
  S.topo = function (g) {
    const L = S.adj(g), indeg = new Array(g.n).fill(0);
    g.edges.forEach(([, v]) => indeg[v]++);
    const deg = indeg.slice(), q = S.PQ(); deg.forEach((d, v) => d === 0 && q.push(v));
    const order = [];
    while (q.size()) { const u = q.pop(); order.push(u); L[u].forEach(({ to }) => { if (--deg[to] === 0) q.push(to); }); }
    return { order, ok: order.length === g.n, indeg };
  };
  /** 강한 연결 요소(타잔). 방향 그래프. → {comp(점마다 요소 번호, 위상 순서의 역순으로 매겨진다), count} */
  S.scc = function (g) {
    const L = S.adj(g), n = g.n, idx = new Array(n).fill(-1), low = new Array(n).fill(0), on = new Array(n).fill(false), comp = new Array(n).fill(-1), st = [];
    let t = 0, c = 0;
    for (let s = 0; s < n; s++) {
      if (idx[s] !== -1) continue;
      const stack = [[s, 0]]; idx[s] = low[s] = t++; st.push(s); on[s] = true;
      while (stack.length) {
        const top = stack[stack.length - 1], u = top[0];
        if (top[1] < L[u].length) {
          const v = L[u][top[1]++].to;
          if (idx[v] === -1) { idx[v] = low[v] = t++; st.push(v); on[v] = true; stack.push([v, 0]); }
          else if (on[v]) low[u] = Math.min(low[u], idx[v]);
        } else {
          stack.pop();
          if (stack.length) { const p = stack[stack.length - 1][0]; low[p] = Math.min(low[p], low[u]); }
          if (low[u] === idx[u]) { let v; do { v = st.pop(); on[v] = false; comp[v] = c; } while (v !== u); c++; }
        }
      }
    }
    return { comp, count: c };
  };
  /** 크루스칼. 무방향. → {edges(고른 간선 번호), weight, trace:[["take"|"skip", id]], forest(연결 요소가 여럿이면 true)} 같은 가중치는 번호 순 */
  S.kruskal = function (g) {
    const ids = S.range(g.edges.length).sort((p, q) => (g.edges[p][2] - g.edges[q][2]) || p - q), uf = S.UF(g.n), edges = [], trace = [];
    let weight = 0;
    ids.forEach((id) => { const [u, v, w] = g.edges[id]; if (uf.union(u, v)) { edges.push(id); weight += w; trace.push(["take", id]); } else trace.push(["skip", id]); });
    return { edges, weight, trace, forest: edges.length < g.n - 1 };
  };
  /** 프림(이진 힙). 무방향, s에서 시작. → {edges(고른 간선 번호, 고른 순서), weight, order(트리에 들어온 점 순서), trace:[["add", v, id]]} */
  S.prim = function (g, s = 0) {
    const L = S.adj(g), inT = new Array(g.n).fill(false), edges = [], order = [], trace = [];
    let weight = 0; const q = S.PQ((x, y) => x[0] - y[0] || x[2] - y[2]);
    const add = (v, id) => { inT[v] = true; order.push(v); trace.push(["add", v, id]); L[v].forEach(({ to, w, id: e }) => { if (!inT[to]) q.push([w, to, e]); }); };
    add(s, -1);
    while (q.size()) { const [w, v, id] = q.pop(); if (inT[v]) continue; edges.push(id); weight += w; add(v, id); }
    return { edges, weight, order, trace };
  };
  /**
   * 최대 흐름(에드먼즈-카프: BFS로 가장 짧은 증가 경로, method "dfs"면 DFS로 찾은 아무 경로 = 포드-풀커슨).
   * AL.maxflow(n, edges[[u, v, cap]], s, t, {method}) → {flow, paths:[{path:[점…], edges:[잔여 간선 번호…], push}], flowOn(원래 간선마다 흐름), cut(최소 컷의 s쪽 점 집합 배열), cutEdges(원래 간선 번호)}
   */
  S.maxflow = function (n, edges, s, t, opts = {}) {
    const to = [], cap = [], head = S.range(n, () => []);
    edges.forEach(([u, v, c]) => { head[u].push(to.length); to.push(v); cap.push(c); head[v].push(to.length); to.push(u); cap.push(0); });
    const paths = []; let flow = 0;
    const find = () => {
      const prev = new Array(n).fill(-1); prev[s] = -2;
      if (opts.method === "dfs") {
        const st = [s];
        while (st.length) { const u = st.pop(); if (u === t) break; for (let k = head[u].length - 1; k >= 0; k--) { const e = head[u][k]; if (cap[e] > 0 && prev[to[e]] === -1) { prev[to[e]] = e; st.push(to[e]); } } }
      } else {
        const q = [s];
        for (let h = 0; h < q.length && prev[t] === -1; h++) { const u = q[h]; for (const e of head[u]) if (cap[e] > 0 && prev[to[e]] === -1) { prev[to[e]] = e; q.push(to[e]); } }
      }
      return prev[t] === -1 ? null : prev;
    };
    for (let guard = 0; guard < 10000; guard++) {
      const prev = find(); if (!prev) break;
      const es = []; for (let v = t; v !== s; v = to[prev[v] ^ 1]) es.push(prev[v]);
      es.reverse();
      const push = Math.min(...es.map((e) => cap[e]));
      es.forEach((e) => { cap[e] -= push; cap[e ^ 1] += push; });
      flow += push; paths.push({ path: [s].concat(es.map((e) => to[e])), edges: es, push });
    }
    const seen = new Array(n).fill(false), q = [s]; seen[s] = true;
    for (let h = 0; h < q.length; h++) for (const e of head[q[h]]) if (cap[e] > 0 && !seen[to[e]]) { seen[to[e]] = true; q.push(to[e]); }
    const flowOn = edges.map((e, i) => cap[2 * i + 1]);
    const cutEdges = edges.map((e, i) => i).filter((i) => seen[edges[i][0]] && !seen[edges[i][1]]);
    return { flow, paths, flowOn, cut: S.range(n).filter((v) => seen[v]), cutEdges };
  };

  /* ------------------------------------------------------------ 동적 계획법 */
  /** 최장 공통 부분 수열. AL.lcs(a, b) (문자열 또는 배열) → {len, table((m+1)×(n+1)), seq(한 가지 답, 문자열이면 문자열)} */
  S.lcs = function (a, b) {
    const m = a.length, n = b.length, T = S.range(m + 1, () => new Array(n + 1).fill(0));
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) T[i][j] = a[i - 1] === b[j - 1] ? T[i - 1][j - 1] + 1 : Math.max(T[i - 1][j], T[i][j - 1]);
    const out = []; let i = m, j = n;
    while (i > 0 && j > 0) { if (a[i - 1] === b[j - 1]) { out.push(a[i - 1]); i--; j--; } else if (T[i - 1][j] >= T[i][j - 1]) i--; else j--; }
    out.reverse();
    return { len: T[m][n], table: T, seq: typeof a === "string" ? out.join("") : out };
  };
  /**
   * 편집 거리(레벤슈타인). AL.editDistance(a, b, {ins, del, sub}) 기본 비용 1. → {d, table, ops:[["keep"|"sub"|"ins"|"del", 글자…]]}
   */
  S.editDistance = function (a, b, c = {}) {
    const ins = c.ins == null ? 1 : c.ins, del = c.del == null ? 1 : c.del, sub = c.sub == null ? 1 : c.sub, m = a.length, n = b.length;
    const T = S.range(m + 1, (i) => S.range(n + 1, (j) => (i === 0 ? j * ins : j === 0 ? i * del : 0)));
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) T[i][j] = Math.min(T[i - 1][j] + del, T[i][j - 1] + ins, T[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : sub));
    const ops = []; let i = m, j = n;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && T[i][j] === T[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : sub)) { ops.push([a[i - 1] === b[j - 1] ? "keep" : "sub", a[i - 1], b[j - 1]]); i--; j--; }
      else if (i > 0 && T[i][j] === T[i - 1][j] + del) { ops.push(["del", a[i - 1]]); i--; }
      else { ops.push(["ins", b[j - 1]]); j--; }
    }
    return { d: T[m][n], table: T, ops: ops.reverse() };
  };
  /** 0/1 배낭. items [{w, v}], 용량 W(정수). → {best, table((n+1)×(W+1)), chosen(번호 배열)} */
  S.knapsack = function (items, W) {
    const n = items.length, T = S.range(n + 1, () => new Array(W + 1).fill(0));
    for (let i = 1; i <= n; i++) { const { w, v } = items[i - 1]; for (let c = 0; c <= W; c++) T[i][c] = Math.max(T[i - 1][c], c >= w ? T[i - 1][c - w] + v : -Infinity); }
    const chosen = []; let c = W;
    for (let i = n; i > 0; i--) if (T[i][c] !== T[i - 1][c]) { chosen.push(i - 1); c -= items[i - 1].w; }
    return { best: T[n][W], table: T, chosen: chosen.reverse() };
  };
  /** 거스름돈: 동전 종류 coins로 amount를 만드는 최소 동전 수(못 만들면 Infinity)와 방법의 수. → {min, ways, used(최소일 때 쓴 동전들), table(최소 동전 수 배열)} */
  S.coinChange = function (coins, amount) {
    const best = new Array(amount + 1).fill(Infinity), from = new Array(amount + 1).fill(-1), ways = new Array(amount + 1).fill(0);
    best[0] = 0; ways[0] = 1;
    for (let x = 1; x <= amount; x++) coins.forEach((c) => { if (c <= x && best[x - c] + 1 < best[x]) { best[x] = best[x - c] + 1; from[x] = c; } });
    coins.forEach((c) => { for (let x = c; x <= amount; x++) ways[x] += ways[x - c]; });
    const used = []; if (best[amount] < Infinity) for (let x = amount; x > 0; x -= from[x]) used.push(from[x]);
    return { min: best[amount], ways: ways[amount], used, table: best };
  };
  /** 최장 증가 부분 수열(엄격히 증가, O(n log n)). → {len, seq(한 가지 답), tails(각 단계의 꼬리 배열 길이 기록)} */
  S.lis = function (a) {
    const tails = [], tailIdx = [], prev = new Array(a.length).fill(-1), hist = [];
    a.forEach((x, i) => {
      let lo = 0, hi = tails.length; while (lo < hi) { const m = (lo + hi) >> 1; if (tails[m] < x) lo = m + 1; else hi = m; }
      tails[lo] = x; tailIdx[lo] = i; prev[i] = lo ? tailIdx[lo - 1] : -1; hist.push(tails.length);
    });
    const seq = []; for (let i = tailIdx[tails.length - 1]; i != null && i >= 0; i = prev[i]) seq.push(a[i]);
    return { len: tails.length, seq: seq.reverse(), tails: hist };
  };

  /* ------------------------------------------------------------ 문자열 탐색 */
  /** 단순 탐색. → {matches(시작 위치들), cmp(글자 비교 수)} */
  S.naiveSearch = function (t, p) {
    const matches = []; let cmp = 0;
    for (let s = 0; s + p.length <= t.length; s++) { let j = 0; while (j < p.length) { cmp++; if (t[s + j] !== p[j]) break; j++; } if (j === p.length) matches.push(s); }
    return { matches, cmp };
  };
  /** KMP 실패 함수: fail[i] = p[0..i]의 접두사이면서 접미사인 가장 긴 진부분 문자열의 길이 */
  S.kmpFail = function (p) {
    const f = new Array(p.length).fill(0);
    for (let i = 1, k = 0; i < p.length; i++) { while (k > 0 && p[i] !== p[k]) k = f[k - 1]; if (p[i] === p[k]) k++; f[i] = k; }
    return f;
  };
  /** KMP 탐색. → {matches, cmp, fail, trace:[[i(본문 위치), j(패턴 위치), 같으면 true]]} */
  S.kmpSearch = function (t, p) {
    const f = S.kmpFail(p), matches = [], trace = []; let cmp = 0;
    for (let i = 0, j = 0; i < t.length; i++) {
      for (;;) { cmp++; const eq = t[i] === p[j]; trace.push([i, j, eq]); if (eq || j === 0) { if (eq) j++; break; } j = f[j - 1]; }
      if (j === p.length) { matches.push(i - p.length + 1); j = f[j - 1]; }
    }
    return { matches, cmp, fail: f, trace };
  };
  /**
   * 라빈-카프(다항식 롤링 해시 mod q). AL.rabinKarp(t, p, {base: 256, mod: 101}) → {matches, spurious(해시는 같았지만 글자가 달랐던 횟수), cmp(글자 비교), hashes(창마다 해시)}
   */
  S.rabinKarp = function (t, p, o = {}) {
    const B = o.base || 256, Q = o.mod || 101, m = p.length, n = t.length, code = (c) => c.charCodeAt(0);
    const res = { matches: [], spurious: 0, cmp: 0, hashes: [] };
    if (m === 0 || m > n) return res;
    let hp = 0, ht = 0, h = 1;
    for (let i = 0; i < m - 1; i++) h = (h * B) % Q;
    for (let i = 0; i < m; i++) { hp = (hp * B + code(p[i])) % Q; ht = (ht * B + code(t[i])) % Q; }
    for (let s = 0; s + m <= n; s++) {
      res.hashes.push(ht);
      if (ht === hp) { let j = 0; while (j < m) { res.cmp++; if (t[s + j] !== p[j]) break; j++; } if (j === m) res.matches.push(s); else res.spurious++; }
      if (s + m < n) { ht = ((ht - ((code(t[s]) * h) % Q) + Q) * B + code(t[s + m])) % Q; }
    }
    return res;
  };

  /* ------------------------------------------------------------ 허프만 부호와 외판원 문제 */
  /** 허프만 부호. freqs {글자: 빈도}. → {codes {글자: "0101"}, bits(총 비트), tree(루트 노드 {w, ch?, l?, r?})} 같은 무게는 먼저 만든 것이 먼저 */
  S.huffman = function (freqs) {
    const keys = Object.keys(freqs); let id = 0;
    const q = S.PQ((x, y) => x.w - y.w || x.id - y.id);
    keys.forEach((ch) => q.push({ w: freqs[ch], ch, id: id++ }));
    if (keys.length === 1) { const only = q.pop(); return { codes: { [only.ch]: "0" }, bits: only.w, tree: only }; }
    while (q.size() > 1) { const l = q.pop(), r = q.pop(); q.push({ w: l.w + r.w, l, r, id: id++ }); }
    const tree = q.pop(), codes = {};
    const walk = (nd, s) => { if (nd.ch != null) { codes[nd.ch] = s; return; } walk(nd.l, s + "0"); walk(nd.r, s + "1"); };
    walk(tree, "");
    return { codes, bits: S.sum(keys.map((k) => freqs[k] * codes[k].length)), tree };
  };
  /** 순회 길이(닫힌 경로). pts [[x, y]], tour 점 번호 순서 */
  S.tourLength = (pts, tour) => S.sum(tour.map((v, i) => { const a = pts[v], b = pts[tour[(i + 1) % tour.length]]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }));
  /** 최근접 이웃 휴리스틱 */
  S.nearestNeighbor = function (pts, start = 0) {
    const n = pts.length, used = new Array(n).fill(false), tour = [start]; used[start] = true;
    for (let k = 1; k < n; k++) { const u = tour[tour.length - 1]; let best = -1, bd = Infinity; for (let v = 0; v < n; v++) if (!used[v]) { const d = Math.hypot(pts[u][0] - pts[v][0], pts[u][1] - pts[v][1]); if (d < bd) { bd = d; best = v; } } used[best] = true; tour.push(best); }
    return tour;
  };
  /** 2-opt 지역 탐색: 더 짧아지는 두 간선 맞바꾸기를 더 이상 없을 때까지(가장 먼저 찾은 개선을 바로 적용). → {tour, moves, history(길이 기록)} */
  S.twoOpt = function (pts, tour0, maxMoves = 10000) {
    const tour = tour0.slice(), n = tour.length, d = (a, b) => Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]), history = [S.tourLength(pts, tour)];
    let moves = 0, better = true;
    while (better && moves < maxMoves) {
      better = false;
      for (let i = 0; i < n - 1 && !better; i++) for (let j = i + 2; j < n && !better; j++) {
        if (i === 0 && j === n - 1) continue;
        const a = tour[i], b = tour[i + 1], c = tour[j], e = tour[(j + 1) % n];
        if (d(a, c) + d(b, e) < d(a, b) + d(c, e) - 1e-12) { for (let x = i + 1, y = j; x < y; x++, y--) { const t = tour[x]; tour[x] = tour[y]; tour[y] = t; } moves++; better = true; history.push(S.tourLength(pts, tour)); }
      }
    }
    return { tour, moves, history };
  };
  /** 최적 순회(헬드-카프 동적 계획법, n ≤ 13). → {tour, length} */
  S.heldKarp = function (pts) {
    const n = pts.length; if (n <= 2) return { tour: S.range(n), length: S.tourLength(pts, S.range(n)) };
    const d = (a, b) => Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]), N = 1 << (n - 1);
    const dp = new Float64Array(N * (n - 1)).fill(Infinity), par = new Int16Array(N * (n - 1)).fill(-1);
    for (let j = 0; j < n - 1; j++) dp[(1 << j) * (n - 1) + j] = d(0, j + 1);
    for (let m = 1; m < N; m++) for (let j = 0; j < n - 1; j++) {
      if (!(m & (1 << j))) continue; const cur = dp[m * (n - 1) + j]; if (cur === Infinity) continue;
      for (let k = 0; k < n - 1; k++) { if (m & (1 << k)) continue; const nm = m | (1 << k), v = cur + d(j + 1, k + 1); if (v < dp[nm * (n - 1) + k]) { dp[nm * (n - 1) + k] = v; par[nm * (n - 1) + k] = j; } }
    }
    let best = Infinity, last = -1;
    for (let j = 0; j < n - 1; j++) { const v = dp[(N - 1) * (n - 1) + j] + d(j + 1, 0); if (v < best) { best = v; last = j; } }
    const tour = []; let m = N - 1, j = last;
    while (j !== -1) { tour.push(j + 1); const pj = par[m * (n - 1) + j]; m ^= 1 << j; j = pj; }
    tour.push(0); tour.reverse();
    return { tour, length: best };
  };

  /* ------------------------------------------------------------ 트리 배치 */
  /**
   * 이진 트리를 그리기 위한 좌표: 중위 순회 순서를 x로, 깊이를 y로. AL.layoutBinary(root, {left: "l", right: "r"})
   * → [{node, x(0부터), y(깊이), parent(배치 배열의 번호 또는 -1)}], 노드가 없으면 []
   */
  S.layoutBinary = function (root, o = {}) {
    const L = o.left || "l", R = o.right || "r", out = []; let x = 0;
    const go = (nd, depth, parent) => {
      if (!nd) return;
      const slot = { node: nd, x: 0, y: depth, parent }; const idx = out.length; out.push(slot);
      go(nd[L], depth + 1, idx); slot.x = x++; go(nd[R], depth + 1, idx);
    };
    go(root, 0, -1);
    return out;
  };

  return S;
});
