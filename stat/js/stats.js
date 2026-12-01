/* ==========================================================================
   StatBook 통계 계산 — 전역 객체 Stats (Node에서는 scripts/lib/stats.cjs로 불러온다)
   시뮬레이터와 본문 예제 검사(scripts/*.cjs)가 이 파일 하나를 함께 쓴다.
   모든 무작위는 Stats.rng(seed)에서만 나온다. 같은 시드는 항상 같은 결과를 낸다.
   Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Stats = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const S = {};

  /* ------------------------------------------------------------ 난수 */
  /**
   * 시드가 있는 난수 생성기(sfc32, 시드는 splitmix32로 섞는다).
   *   const r = Stats.rng(7);  r() → [0,1)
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

  /* ------------------------------------------------------------ 기술통계 */
  const asc = (x) => x.slice().sort((p, q) => p - q);
  S.sorted = asc;
  S.range = (n, f) => Array.from({ length: n }, (_, i) => (f ? f(i) : i));
  S.linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  S.sum = (x) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i]; return s; };
  S.mean = (x) => S.sum(x) / x.length;
  /** 표본 분산(n − 1로 나눔). ddof=0이면 모분산 */
  S.variance = function (x, ddof = 1) { const m = S.mean(x); let s = 0; for (let i = 0; i < x.length; i++) s += (x[i] - m) * (x[i] - m); return s / (x.length - ddof); };
  S.sd = (x, ddof = 1) => Math.sqrt(S.variance(x, ddof));
  /** 분위수(선형 보간: R의 type 7, 엑셀 PERCENTILE.INC, NumPy 기본값과 같다) */
  S.quantile = function (x, p) { const s = asc(x), h = (s.length - 1) * p, i = Math.floor(h); return i + 1 < s.length ? s[i] + (h - i) * (s[i + 1] - s[i]) : s[s.length - 1]; };
  S.median = (x) => S.quantile(x, 0.5);
  S.iqr = (x) => S.quantile(x, 0.75) - S.quantile(x, 0.25);
  /** 중앙값 절대편차. scaled=true면 정규분포의 표준편차와 비교할 수 있게 1.4826을 곱한다 */
  S.mad = function (x, scaled = false) { const m = S.median(x); return S.median(x.map((v) => Math.abs(v - m))) * (scaled ? 1.482602218505602 : 1); };
  /** 절사평균: 양쪽에서 trim 비율만큼 버린다(0.1 → 아래 10%, 위 10%) */
  S.trimmedMean = function (x, trim = 0.1) { const s = asc(x), k = Math.floor(s.length * trim); return S.mean(s.slice(k, s.length - k)); };
  S.geoMean = (x) => Math.exp(S.mean(x.map(Math.log)));
  S.harmMean = (x) => x.length / S.sum(x.map((v) => 1 / v));
  S.weightedMean = (x, w) => S.sum(x.map((v, i) => v * w[i])) / S.sum(w);
  /** 왜도(모멘트 추정 g1) */
  S.skew = function (x) { const m = S.mean(x), n = x.length; let a = 0, b = 0; for (const v of x) { const d = v - m; a += d * d; b += d * d * d; } return b / n / Math.pow(a / n, 1.5); };
  /** 상자그림 값: 수염은 사분위 바깥 1.5×IQR 안의 마지막 값 */
  S.boxStats = function (x) {
    const s = asc(x), q1 = S.quantile(s, 0.25), med = S.quantile(s, 0.5), q3 = S.quantile(s, 0.75), w = 1.5 * (q3 - q1);
    const inside = s.filter((v) => v >= q1 - w && v <= q3 + w);
    return { min: s[0], q1, med, q3, max: s[s.length - 1], lo: inside[0], hi: inside[inside.length - 1], out: s.filter((v) => v < q1 - w || v > q3 + w) };
  };
  /** 히스토그램: 구간 [x0, x1) (마지막 구간만 오른쪽 끝 포함). 반환 [{x0, x1, n, density}] */
  S.histogram = function (x, opts = {}) {
    let lo = opts.min == null ? Math.min(...x) : opts.min, hi = opts.max == null ? Math.max(...x) : opts.max;
    if (lo === hi) { lo -= 0.5; hi += 0.5; }
    const k = opts.bins || Math.max(1, Math.ceil(Math.log2(x.length) + 1)), w = (hi - lo) / k;
    const out = S.range(k, (i) => ({ x0: lo + i * w, x1: lo + (i + 1) * w, n: 0, density: 0 }));
    x.forEach((v) => { if (v < lo || v > hi) return; out[Math.min(k - 1, Math.floor((v - lo) / w))].n++; });
    out.forEach((b) => { b.density = b.n / (x.length * w); });
    return out;
  };
  /** 가우스 커널 밀도 추정. bw를 생략하면 실버만 규칙(0.9 × min(sd, IQR/1.34) × n^(−1/5)) */
  S.kde = function (x, grid, bw) {
    if (!bw) { const q = S.iqr(x) / 1.34, sd = S.sd(x); bw = 0.9 * (q > 0 ? Math.min(sd, q) : sd) * Math.pow(x.length, -0.2) || 1; }
    return grid.map((g) => [g, S.sum(x.map((v) => Math.exp(-0.5 * ((g - v) / bw) ** 2))) / (x.length * bw * Math.sqrt(2 * Math.PI))]);
  };
  /** 순위(동점은 평균 순위) */
  S.rank = function (x) {
    const idx = x.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), out = new Array(x.length);
    for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; for (let k = i; k <= j; k++) out[idx[k][1]] = (i + j) / 2 + 1; i = j + 1; }
    return out;
  };
  S.cov = function (x, y, ddof = 1) { const a = S.mean(x), b = S.mean(y); let s = 0; for (let i = 0; i < x.length; i++) s += (x[i] - a) * (y[i] - b); return s / (x.length - ddof); };
  S.corr = (x, y) => S.cov(x, y) / (S.sd(x) * S.sd(y));
  S.spearman = (x, y) => S.corr(S.rank(x), S.rank(y));

  /* ------------------------------------------------------------ 특수함수 */
  const LG = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  S.gammaln = function gl(x) {
    if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - gl(1 - x);
    x -= 1; let a = LG[0]; const t = x + 7.5;
    for (let i = 1; i < 9; i++) a += LG[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  };
  S.lnChoose = (n, k) => (k < 0 || k > n ? -Infinity : S.gammaln(n + 1) - S.gammaln(k + 1) - S.gammaln(n - k + 1));
  /** 정규화된 불완전 감마함수. upper=true면 Q(a, x) = 1 − P(a, x)를 꼬리까지 정확하게 */
  S.gammainc = function (a, x, upper = false) {
    if (x <= 0) return upper ? 1 : 0;
    if (x === Infinity) return upper ? 0 : 1;
    const pre = Math.exp(-x + a * Math.log(x) - S.gammaln(a));
    if (x < a + 1) {
      let ap = a, del = 1 / a, sum = del;
      for (let i = 0; i < 10000; i++) { ap++; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-16) break; }
      return upper ? 1 - sum * pre : sum * pre;
    }
    let b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
    for (let i = 1; i < 10000; i++) {
      const an = -i * (i - a); b += 2;
      d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d; const del = d * c; h *= del;
      if (Math.abs(del - 1) < 1e-15) break;
    }
    return upper ? pre * h : 1 - pre * h;
  };
  /** 정규화된 불완전 베타함수 I_x(a, b) */
  S.betainc = function (x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(S.gammaln(a + b) - S.gammaln(a) - S.gammaln(b) + a * Math.log(x) + b * Math.log1p(-x));
    const cf = (xx, p, q) => {
      let c = 1, d = 1 - ((p + q) * xx) / (p + 1); if (Math.abs(d) < 1e-300) d = 1e-300;
      d = 1 / d; let h = d;
      for (let m = 1; m < 10000; m++) {
        const m2 = 2 * m;
        let aa = (m * (q - m) * xx) / ((p - 1 + m2) * (p + m2));
        d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; h *= d * c;
        aa = (-(p + m) * (p + q + m) * xx) / ((p + m2) * (p + 1 + m2));
        d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d;
        const del = d * c; h *= del;
        if (Math.abs(del - 1) < 1e-15) break;
      }
      return h;
    };
    return x < (a + 1) / (a + b + 2) ? (bt * cf(x, a, b)) / a : 1 - (bt * cf(1 - x, b, a)) / b;
  };
  /** 단조증가 누적함수의 역함수(이분법) */
  function invert(cdf, p, lo, hi) {
    for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (m === lo || m === hi) break; if (cdf(m) < p) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }

  /* ------------------------------------------------------------ 분포 */
  S.norm = {
    pdf: (x, mu = 0, s = 1) => Math.exp(-0.5 * ((x - mu) / s) ** 2) / (s * Math.sqrt(2 * Math.PI)),
    cdf(x, mu = 0, s = 1) { const z = (x - mu) / s, q = 0.5 * S.gammainc(0.5, (z * z) / 2, true); return z > 0 ? 1 - q : q; },
    /** 오른쪽 꼬리 확률 P(Z > z) */
    sf(x, mu = 0, s = 1) { return S.norm.cdf(-((x - mu) / s)); },
    inv(p, mu = 0, s = 1) { // Acklam 근사 뒤 뉴턴 보정
      if (p <= 0) return -Infinity;
      if (p >= 1) return Infinity;
      if (p > 0.5) return 2 * mu - S.norm.inv(1 - p, mu, s);
      const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239], b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1], c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
      let x;
      if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
      else { const q = p - 0.5, t = q * q; x = ((((((a[0] * t + a[1]) * t + a[2]) * t + a[3]) * t + a[4]) * t + a[5]) * q) / (((((b[0] * t + b[1]) * t + b[2]) * t + b[3]) * t + b[4]) * t + 1); }
      for (let i = 0; i < 2; i++) { const e = S.norm.cdf(x) - p, f = S.norm.pdf(x); if (!(f > 0)) break; const u = e / f; x -= u / (1 + (x * u) / 2); }
      return mu + s * x;
    },
  };
  S.t = {
    pdf: (x, df) => Math.exp(S.gammaln((df + 1) / 2) - S.gammaln(df / 2) - 0.5 * Math.log(df * Math.PI) - ((df + 1) / 2) * Math.log1p((x * x) / df)),
    cdf(x, df) { const q = 0.5 * S.betainc(df / (df + x * x), df / 2, 0.5); return x > 0 ? 1 - q : q; },
    inv(p, df) { if (p === 0.5) return 0; if (p > 0.5) return -S.t.inv(1 - p, df); let lo = -1; while (S.t.cdf(lo, df) > p) lo *= 2; return invert((v) => S.t.cdf(v, df), p, lo, 0); },
    /** 양측 p값 */
    p2: (tv, df) => S.betainc(df / (df + tv * tv), df / 2, 0.5),
  };
  S.chi2 = {
    pdf: (x, k) => (x <= 0 ? 0 : Math.exp((k / 2 - 1) * Math.log(x) - x / 2 - (k / 2) * Math.LN2 - S.gammaln(k / 2))),
    cdf: (x, k) => S.gammainc(k / 2, x / 2),
    sf: (x, k) => S.gammainc(k / 2, x / 2, true),
    inv(p, k) { let hi = k + 10; while (S.chi2.cdf(hi, k) < p) hi *= 2; return invert((v) => S.chi2.cdf(v, k), p, 0, hi); },
  };
  S.F = {
    cdf: (x, a, b) => (x <= 0 ? 0 : S.betainc((a * x) / (a * x + b), a / 2, b / 2)),
    sf: (x, a, b) => (x <= 0 ? 1 : S.betainc(b / (a * x + b), b / 2, a / 2)),
    inv(p, a, b) { let hi = 4; while (S.F.cdf(hi, a, b) < p) hi *= 2; return invert((v) => S.F.cdf(v, a, b), p, 0, hi); },
  };
  S.beta = {
    pdf(x, a, b) { if (x < 0 || x > 1) return 0; if (x === 0) return a === 1 ? b : a < 1 ? Infinity : 0; if (x === 1) return b === 1 ? a : b < 1 ? Infinity : 0; return Math.exp(S.gammaln(a + b) - S.gammaln(a) - S.gammaln(b) + (a - 1) * Math.log(x) + (b - 1) * Math.log1p(-x)); },
    cdf: (x, a, b) => S.betainc(x, a, b),
    inv: (p, a, b) => invert((v) => S.betainc(v, a, b), p, 0, 1),
    mean: (a, b) => a / (a + b),
  };
  S.binom = {
    pmf: (k, n, p) => (k < 0 || k > n ? 0 : p <= 0 ? +(k === 0) : p >= 1 ? +(k === n) : Math.exp(S.lnChoose(n, k) + k * Math.log(p) + (n - k) * Math.log1p(-p))),
    cdf: (k, n, p) => { k = Math.floor(k); return k < 0 ? 0 : k >= n ? 1 : S.betainc(1 - p, n - k, k + 1); },
  };
  S.pois = {
    pmf: (k, l) => (k < 0 ? 0 : l <= 0 ? +(k === 0) : Math.exp(k * Math.log(l) - l - S.gammaln(k + 1))),
    cdf: (k, l) => (k < 0 ? 0 : S.gammainc(Math.floor(k) + 1, l, true)),
  };
  S.expo = { pdf: (x, mean) => (x < 0 ? 0 : Math.exp(-x / mean) / mean), cdf: (x, mean) => (x < 0 ? 0 : 1 - Math.exp(-x / mean)) };
  S.lognorm = {
    pdf: (x, mu, s) => (x <= 0 ? 0 : Math.exp(-0.5 * ((Math.log(x) - mu) / s) ** 2) / (x * s * Math.sqrt(2 * Math.PI))),
    cdf: (x, mu, s) => (x <= 0 ? 0 : S.norm.cdf(Math.log(x), mu, s)),
  };

  /* ------------------------------------------------------------ 추정과 구간 */
  /** 평균의 t 신뢰구간 {mean, se, df, lo, hi, moe} */
  S.ciMean = function (x, conf = 0.95) { const n = x.length, mean = S.mean(x), se = S.sd(x) / Math.sqrt(n), df = n - 1, moe = S.t.inv(0.5 + conf / 2, df) * se; return { mean, se, df, lo: mean - moe, hi: mean + moe, moe }; };
  /** 비율의 신뢰구간. method: "wilson"(기본) | "wald" | "exact"(클로퍼–피어슨) */
  S.ciProp = function (k, n, conf = 0.95, method = "wilson") {
    const p = k / n, z = S.norm.inv(0.5 + conf / 2), a = 1 - conf;
    if (method === "wald") { const m = z * Math.sqrt((p * (1 - p)) / n); return { p, lo: p - m, hi: p + m }; }
    if (method === "exact") return { p, lo: k === 0 ? 0 : S.beta.inv(a / 2, k, n - k + 1), hi: k === n ? 1 : S.beta.inv(1 - a / 2, k + 1, n - k) };
    const z2 = z * z, c = (p + z2 / (2 * n)) / (1 + z2 / n), m = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
    return { p, lo: k === 0 ? 0 : c - m, hi: k === n ? 1 : c + m };
  };
  /** 백분위수 부트스트랩 {est, lo, hi, se, reps} */
  S.bootstrap = function (x, stat, opts = {}) {
    const r = opts.rng || S.rng(opts.seed == null ? 1 : opts.seed), B = opts.B || 2000, conf = opts.conf || 0.95, reps = new Array(B);
    for (let b = 0; b < B; b++) reps[b] = stat(r.boot(x));
    return { est: stat(x), lo: S.quantile(reps, (1 - conf) / 2), hi: S.quantile(reps, (1 + conf) / 2), se: S.sd(reps), reps };
  };

  /* ------------------------------------------------------------ 검정 */
  /** 일표본 t 검정 */
  S.tTest = function (x, mu0 = 0, conf = 0.95) { const c = S.ciMean(x, conf), t = (c.mean - mu0) / c.se; return Object.assign(c, { t, p: S.t.p2(t, c.df), d: (c.mean - mu0) / S.sd(x) }); };
  /** 대응표본 t 검정(y − x의 평균) */
  S.pairedT = (x, y, conf = 0.95) => S.tTest(y.map((v, i) => v - x[i]), 0, conf);
  /** 웰치 t 검정. diff = mean(y) − mean(x) */
  S.welch = function (x, y, conf = 0.95) {
    const a = S.variance(x) / x.length, b = S.variance(y) / y.length, se = Math.sqrt(a + b);
    const df = (a + b) ** 2 / (a ** 2 / (x.length - 1) + b ** 2 / (y.length - 1)), diff = S.mean(y) - S.mean(x), t = diff / se, moe = S.t.inv(0.5 + conf / 2, df) * se;
    return { diff, se, t, df, p: S.t.p2(t, df), lo: diff - moe, hi: diff + moe };
  };
  /** 등분산 t 검정(스튜던트) */
  S.studentT = function (x, y, conf = 0.95) {
    const n = x.length, m = y.length, df = n + m - 2, sp2 = ((n - 1) * S.variance(x) + (m - 1) * S.variance(y)) / df, se = Math.sqrt(sp2 * (1 / n + 1 / m)), diff = S.mean(y) - S.mean(x), t = diff / se, moe = S.t.inv(0.5 + conf / 2, df) * se;
    return { diff, se, t, df, p: S.t.p2(t, df), lo: diff - moe, hi: diff + moe };
  };
  /** 코헨의 d(합동 표준편차). diff = mean(y) − mean(x) */
  S.cohenD = function (x, y) { const n = x.length, m = y.length; return (S.mean(y) - S.mean(x)) / Math.sqrt(((n - 1) * S.variance(x) + (m - 1) * S.variance(y)) / (n + m - 2)); };
  /**
   * 두 비율 비교(양측). 검정은 합동 비율 z, 신뢰구간은 합동하지 않은 표준오차를 쓴다.
   * 반환 {pa, pb, diff = pb − pa, rel, z, p, lo, hi, se}
   */
  S.propTest = function (ka, na, kb, nb, conf = 0.95) {
    const pa = ka / na, pb = kb / nb, pool = (ka + kb) / (na + nb), diff = pb - pa;
    const s0 = Math.sqrt(pool * (1 - pool) * (1 / na + 1 / nb)), z = s0 === 0 ? 0 : diff / s0, se = Math.sqrt((pa * (1 - pa)) / na + (pb * (1 - pb)) / nb), moe = S.norm.inv(0.5 + conf / 2) * se;
    return { pa, pb, diff, rel: diff / pa, z, p: 2 * S.norm.sf(Math.abs(z)), se, lo: diff - moe, hi: diff + moe };
  };
  /** 카이제곱 적합도 검정(관측, 기대 비율 또는 기대 도수) */
  S.chi2Gof = function (obs, expected) {
    const n = S.sum(obs), k = S.sum(expected), e = expected.map((v) => (v * n) / k), stat = S.sum(obs.map((o, i) => (o - e[i]) ** 2 / e[i])), df = obs.length - 1;
    return { stat, df, p: S.chi2.sf(stat, df), expected: e };
  };
  /** 카이제곱 독립성 검정(연속성 보정 없음) + 크래머의 V */
  S.chi2Table = function (tab) {
    const rs = tab.map(S.sum), cs = tab[0].map((_, j) => S.sum(tab.map((r) => r[j]))), n = S.sum(rs), expected = tab.map((r, i) => r.map((_, j) => (rs[i] * cs[j]) / n));
    let stat = 0; tab.forEach((r, i) => r.forEach((o, j) => { stat += (o - expected[i][j]) ** 2 / expected[i][j]; }));
    const df = (rs.length - 1) * (cs.length - 1);
    return { stat, df, p: S.chi2.sf(stat, df), expected, v: Math.sqrt(stat / (n * Math.min(rs.length - 1, cs.length - 1))) };
  };
  /** 일원 분산분석 {F, df1, df2, p, ssb, ssw, eta2} */
  S.anova = function (groups) {
    const all = [].concat(...groups), gm = S.mean(all);
    const ssb = S.sum(groups.map((g) => g.length * (S.mean(g) - gm) ** 2)), ssw = S.sum(groups.map((g) => { const m = S.mean(g); return S.sum(g.map((v) => (v - m) ** 2)); }));
    const df1 = groups.length - 1, df2 = all.length - groups.length, F = ssb / df1 / (ssw / df2);
    return { F, df1, df2, p: S.F.sf(F, df1, df2), ssb, ssw, eta2: ssb / (ssb + ssw) };
  };
  /** 만–휘트니 검정(동점 보정 정규근사, 연속성 보정). U는 y가 x보다 큰 쌍의 수(동점 0.5), auc = U/(nm) */
  S.mannWhitney = function (x, y) {
    const n = x.length, m = y.length, N = n + m, rk = S.rank(x.concat(y)), Ry = S.sum(rk.slice(n)), U = Ry - (m * (m + 1)) / 2, cnt = {};
    rk.forEach((v) => { cnt[v] = (cnt[v] || 0) + 1; });
    const tie = S.sum(Object.values(cnt).map((c) => c ** 3 - c)), s = Math.sqrt(((n * m) / 12) * (N + 1 - tie / (N * (N - 1)))), dev = U - (n * m) / 2;
    const z = s === 0 ? 0 : (Math.sign(dev) * Math.max(0, Math.abs(dev) - 0.5)) / s;
    return { U, z, p: Math.min(1, 2 * S.norm.sf(Math.abs(z))), auc: U / (n * m) };
  };
  /** 순열 검정(평균 차이, 양측). p는 (이상인 수 + 1)/(B + 1) */
  S.permTest = function (x, y, opts = {}) {
    const r = opts.rng || S.rng(opts.seed == null ? 1 : opts.seed), B = opts.B || 5000, n = x.length, all = x.concat(y), tot = S.sum(all), m = y.length, obs = S.mean(y) - S.mean(x), reps = new Array(B);
    let c = 0;
    for (let b = 0; b < B; b++) { const s = S.sum(r.sample(all, n)), d = (tot - s) / m - s / n; reps[b] = d; if (Math.abs(d) >= Math.abs(obs) - 1e-12) c++; }
    return { obs, reps, count: c, p: (c + 1) / (B + 1) };
  };

  /* ------------------------------------------------------------ 검정력과 표본 크기(정규근사, 양측) */
  /** 두 평균 비교에서 집단당 필요한 표본 수. d = 차이 ÷ 표준편차 */
  S.nMeans = (d, alpha = 0.05, power = 0.8) => Math.ceil((2 * (S.norm.inv(1 - alpha / 2) + S.norm.inv(power)) ** 2) / (d * d));
  /** 두 비율 비교에서 집단당 필요한 표본 수(합동하지 않은 분산) */
  S.nProps = (p1, p2, alpha = 0.05, power = 0.8) => Math.ceil(((S.norm.inv(1 - alpha / 2) + S.norm.inv(power)) ** 2 * (p1 * (1 - p1) + p2 * (1 - p2))) / (p1 - p2) ** 2);
  /** 표준오차 단위로 나타낸 진짜 효과(effect/se)에서 양측 z 검정의 검정력 */
  S.powerZ = function (delta, alpha = 0.05) { const z = S.norm.inv(1 - alpha / 2); return S.norm.sf(z - delta) + S.norm.cdf(-z - delta); };
  S.powerMeans = (d, n, alpha = 0.05) => S.powerZ(d * Math.sqrt(n / 2), alpha);
  S.powerProps = (p1, p2, n, alpha = 0.05) => S.powerZ(Math.abs(p2 - p1) / Math.sqrt((p1 * (1 - p1) + p2 * (1 - p2)) / n), alpha);

  /* ------------------------------------------------------------ 다중 비교: 보정된 p값을 원래 순서로 돌려준다 */
  S.bonferroni = (p) => p.map((v) => Math.min(1, v * p.length));
  S.holm = function (p) { const o = p.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]), out = new Array(p.length); let mx = 0; o.forEach(([v, i], k) => { mx = Math.max(mx, Math.min(1, v * (p.length - k))); out[i] = mx; }); return out; };
  /** 벤자미니–호크버그(FDR) */
  S.bh = function (p) { const m = p.length, o = p.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]), out = new Array(m); let mn = 1; o.forEach(([v, i], k) => { mn = Math.min(mn, (v * m) / (m - k)); out[i] = mn; }); return out; };

  /* ------------------------------------------------------------ 회귀 */
  /** 대칭 양정부호 행렬의 역행렬(가우스–조르당, 부분 피벗). 특이 행렬이면 null */
  S.inverse = function (A) {
    const n = A.length, M = A.map((r, i) => r.concat(S.range(n, (j) => +(i === j)))), scale = Math.max(...A.map((r) => Math.max(...r.map(Math.abs))));
    for (let c = 0; c < n; c++) {
      let p = c; for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
      if (!(Math.abs(M[p][c]) > scale * 1e-13)) return null;
      const t = M[c]; M[c] = M[p]; M[p] = t;
      const v = M[c][c]; for (let j = 0; j < 2 * n; j++) M[c][j] /= v;
      for (let i = 0; i < n; i++) if (i !== c) { const f = M[i][c]; if (f) for (let j = 0; j < 2 * n; j++) M[i][j] -= f * M[c][j]; }
    }
    return M.map((r) => r.slice(n));
  };
  /**
   * 최소제곱 회귀. X는 행 배열(절편 열은 자동으로 붙는다). opts.intercept=false면 붙이지 않는다.
   * 반환 {coef, se, t, p, fitted, resid, sigma, df, r2, adjR2, hat, xtxi, predict(행, conf) → {fit, lo, hi, plo, phi}}
   *   lo·hi는 평균의 신뢰구간, plo·phi는 새 관측의 예측구간
   */
  S.ols = function (X, y, opts = {}) {
    const row = (r) => (opts.intercept === false ? r : [1].concat(r)), D = X.map(row), n = D.length, k = D[0].length;
    const xtx = S.range(k, (i) => S.range(k, (j) => S.sum(D.map((r) => r[i] * r[j])))), xty = S.range(k, (i) => S.sum(D.map((r, q) => r[i] * y[q])));
    const inv = S.inverse(xtx); if (!inv) return null;
    const dot = (a, b) => S.sum(a.map((v, i) => v * b[i])), coef = inv.map((r) => dot(r, xty)), fitted = D.map((r) => dot(r, coef)), resid = y.map((v, i) => v - fitted[i]);
    const sse = S.sum(resid.map((v) => v * v)), my = S.mean(y), sst = S.sum(y.map((v) => (opts.intercept === false ? v * v : (v - my) ** 2))), df = n - k, s2 = sse / df;
    const lev = (r) => dot(r, inv.map((q) => dot(q, r))), se = coef.map((_, i) => Math.sqrt(s2 * inv[i][i])), t = coef.map((c, i) => c / se[i]), r2 = 1 - sse / sst;
    return {
      coef, se, t, p: t.map((v) => S.t.p2(v, df)), fitted, resid, sigma: Math.sqrt(s2), df, r2, adjR2: 1 - ((1 - r2) * (n - (opts.intercept === false ? 0 : 1))) / df, hat: D.map(lev), xtxi: inv,
      predict(r, conf = 0.95) { const d = row(r), fit = dot(d, coef), h = lev(d), q = S.t.inv(0.5 + conf / 2, df), a = q * Math.sqrt(s2 * h), b = q * Math.sqrt(s2 * (1 + h)); return { fit, lo: fit - a, hi: fit + a, plo: fit - b, phi: fit + b }; },
    };
  };
  /** 변수 하나짜리 회귀: {a 절편, b 기울기, ...ols 결과} */
  S.line = function (x, y) { const m = S.ols(x.map((v) => [v]), y); return m && Object.assign(m, { a: m.coef[0], b: m.coef[1] }); };
  S.sigmoid = (z) => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));
  /** 로지스틱 회귀(IRLS, 절편 자동). 완전 분리 등으로 수렴하지 않으면 converged=false. ridge > 0이면 절편 외 계수에 L2 벌점 */
  S.logit = function (X, y, opts = {}) {
    const D = X.map((r) => [1].concat(r)), k = D[0].length, ridge = opts.ridge || 0; let b = new Array(k).fill(0), inv = null, converged = false;
    for (let it = 0; it < 50; it++) {
      const g = new Array(k).fill(0), H = S.range(k, () => new Array(k).fill(0));
      D.forEach((r, i) => { let z = 0; for (let j = 0; j < k; j++) z += r[j] * b[j]; const p = S.sigmoid(z), w = p * (1 - p); for (let j = 0; j < k; j++) { g[j] += r[j] * (y[i] - p); for (let l = 0; l < k; l++) H[j][l] += w * r[j] * r[l]; } });
      for (let j = 1; j < k; j++) { g[j] -= ridge * b[j]; H[j][j] += ridge; }
      inv = S.inverse(H); if (!inv) break;
      const step = inv.map((r) => S.sum(r.map((v, j) => v * g[j]))); b = b.map((v, j) => v + step[j]);
      if (Math.max(...b.map(Math.abs)) > 1e3) break;
      if (Math.max(...step.map(Math.abs)) < 1e-9) { converged = true; break; }
    }
    const se = inv ? b.map((_, j) => Math.sqrt(inv[j][j])) : b.map(() => NaN), z = b.map((v, j) => v / se[j]);
    return { coef: b, se, z, p: z.map((v) => 2 * S.norm.sf(Math.abs(v))), or: b.map(Math.exp), converged, prob: (r) => S.sigmoid(b[0] + S.sum(r.map((v, j) => v * b[j + 1]))) };
  };

  /* ------------------------------------------------------------ 시계열 */
  /** 자기상관 r_0..r_maxLag (분모는 전체 편차 제곱합) */
  S.acf = function (x, maxLag) { const m = S.mean(x), d = x.map((v) => v - m), c0 = S.sum(d.map((v) => v * v)); return S.range(maxLag + 1, (k) => { let s = 0; for (let i = k; i < d.length; i++) s += d[i] * d[i - k]; return s / c0; }); };
  /** 가운데 맞춘 이동평균(짝수 창은 양끝에 절반 무게). 계산할 수 없는 끝은 null */
  S.movingAverage = function (x, w) {
    const h = Math.floor(w / 2), even = w % 2 === 0;
    return x.map((_, i) => { if (i - h < 0 || i + h >= x.length) return null; let s = 0; for (let j = -h; j <= h; j++) s += x[i + j] * (even && Math.abs(j) === h ? 0.5 : 1); return s / w; });
  };
  /** 단순 지수평활. level[i]는 x[0..i]까지 본 수준이며, i+1 시점의 예측값이다. 첫 수준은 x[0] */
  S.ses = function (x, alpha) { const lv = [x[0]]; for (let i = 1; i < x.length; i++) lv.push(alpha * x[i] + (1 - alpha) * lv[i - 1]); return lv; };

  return S;
});
