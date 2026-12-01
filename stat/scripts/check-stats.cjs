/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* js/stats.js 검사: 널리 쓰이는 통계표·공개 예제 값, 정의식을 그대로 계산한 값, 수치 적분, 난수의 이론값과 비교한다. */
const assert = require("node:assert/strict");
const S = require("./lib/stats.cjs");
let checks = 0;
function close(a, b, tol, label) { assert(Number.isFinite(a) && Math.abs(a - b) <= tol, `${label}: ${a} != ${b} (±${tol})`); checks++; }
const simpson = (f, a, b, n = 4000) => { const h = (b - a) / n; let s = f(a) + f(b); for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2); return (s * h) / 3; };

/* 특수함수 */
for (let n = 1, f = 0; n <= 30; n++) { close(S.gammaln(n), f, 1e-10 * Math.max(1, f), `lnΓ(${n})`); f += Math.log(n); }
close(S.gammaln(0.5), Math.log(Math.sqrt(Math.PI)), 1e-12, "lnΓ(½)");

/* 정규분포: 표의 값과 수치 적분 */
close(S.norm.cdf(1.96), 0.9750021048517795, 1e-13, "Φ(1.96)");
close(S.norm.cdf(1), 0.8413447460685429, 1e-13, "Φ(1)");
close(S.norm.cdf(-5) / 2.866515718791939e-7, 1, 1e-10, "Φ(−5)");
close(S.norm.inv(0.975), 1.959963984540054, 1e-12, "z.975");
close(S.norm.inv(0.8), 0.8416212335729143, 1e-12, "z.8");
for (const z of [-3, -0.7, 0.2, 2.5]) close(S.norm.cdf(z), 0.5 + simpson((x) => S.norm.pdf(x), 0, z), 1e-12, "Φ 적분");
for (const p of [1e-9, 1e-4, 0.02, 0.3, 0.5, 0.9, 0.9999]) close(S.norm.cdf(S.norm.inv(p)) / p, 1, 1e-9, `Φ(Φ⁻¹(${p}))`);

/* t·카이제곱·F 분포표 */
for (const [p, df, v] of [[0.975, 1, 12.706], [0.975, 5, 2.571], [0.975, 10, 2.228], [0.975, 30, 2.042], [0.95, 20, 1.725], [0.995, 8, 3.355]]) close(S.t.inv(p, df), v, 6e-4, `t(${p}, ${df})`);
for (const [p, k, v] of [[0.95, 1, 3.841], [0.95, 2, 5.991], [0.95, 10, 18.307], [0.99, 5, 15.086]]) close(S.chi2.inv(p, k), v, 6e-4, `χ²(${p}, ${k})`);
for (const [p, a, b, v] of [[0.95, 1, 10, 4.965], [0.95, 3, 20, 3.098], [0.95, 2, 12, 3.885]]) close(S.F.inv(p, a, b), v, 6e-4, `F(${p}, ${a}, ${b})`);
for (const [tv, df] of [[0.5, 3], [2.1, 7], [4, 40]]) {
  close(S.t.cdf(tv, df), 0.5 + simpson((x) => S.t.pdf(x, df), 0, tv), 1e-10, "t 적분");
  close(S.t.p2(tv, df), S.F.sf(tv * tv, 1, df), 1e-12, "t² = F");
}
for (const [x, k] of [[2.5, 3], [11, 6]]) { close(S.chi2.cdf(x, k), simpson((v) => S.chi2.pdf(v, k), 0, x, 20000), 2e-6, "χ² 적분"); close(S.chi2.cdf(x, k) + S.chi2.sf(x, k), 1, 1e-13, "χ² 합"); }

/* 이산 분포: 누적 = 확률을 하나씩 더한 값 */
for (const [n, p] of [[10, 0.5], [37, 0.08], [200, 0.31]]) { let c = 0; for (let k = 0; k <= n; k++) { c += S.binom.pmf(k, n, p); close(S.binom.cdf(k, n, p), c, 1e-10, `이항(${n}, ${p}) ${k}`); } }
for (const l of [0.5, 4, 33]) { let c = 0; for (let k = 0; k <= l * 3 + 8; k++) { c += S.pois.pmf(k, l); close(S.pois.cdf(k, l), c, 1e-10, `포아송(${l}) ${k}`); } }
for (const [x, a, b] of [[0.3, 2, 5], [0.71, 12, 4]]) close(S.beta.cdf(x, a, b), simpson((v) => S.beta.pdf(v, a, b), 0, x), 1e-9, "베타 적분");
close(S.beta.cdf(S.beta.inv(0.1, 7, 93), 7, 93), 0.1, 1e-10, "베타 역함수");

/* 기술통계 */
close(S.quantile([1, 2, 3, 4], 0.25), 1.75, 1e-12, "분위수(type 7)");
close(S.variance([2, 4, 4, 4, 5, 5, 7, 9], 0), 4, 1e-12, "모분산");
close(S.mad([1, 1, 2, 2, 4, 6, 9]), 1, 1e-12, "MAD");
close(S.geoMean([1.1, 0.9]), Math.sqrt(0.99), 1e-12, "기하평균");
close(S.harmMean([60, 40]), 48, 1e-12, "조화평균");
assert.deepEqual(S.rank([10, 20, 20, 5]), [2, 3.5, 3.5, 1]); checks++;
close(S.sum(S.histogram([0, 1, 1, 2, 3, 3, 3, 4], { bins: 4 }).map((b) => b.density * (b.x1 - b.x0))), 1, 1e-12, "히스토그램 넓이");

/* 앤스컴의 네 쌍둥이: 1973년 논문의 값 */
const ax = [10, 8, 13, 9, 11, 14, 6, 4, 12, 7, 5], ay = [8.04, 6.95, 7.58, 8.81, 8.33, 9.96, 7.24, 4.26, 10.84, 4.82, 5.68];
const an = S.line(ax, ay);
close(an.a, 3.0001, 1e-4, "앤스컴 절편"); close(an.b, 0.5001, 1e-4, "앤스컴 기울기"); close(an.r2, 0.6665, 1e-4, "앤스컴 R²"); close(S.corr(ax, ay), 0.8164, 1e-4, "앤스컴 r");
close(an.se[1], 0.1179, 1e-4, "앤스컴 se"); close(an.p[1], 0.00217, 1e-5, "앤스컴 p"); close(S.sum(an.hat), 2, 1e-10, "지렛대 합 = 계수 수");

/* 스튜던트의 수면 자료(1908, R의 sleep): 공개된 검정 결과 */
const s1 = [0.7, -1.6, -0.2, -1.2, -0.1, 3.4, 3.7, 0.8, 0.0, 2.0], s2 = [1.9, 0.8, 1.1, 0.1, -0.1, 4.4, 5.5, 1.6, 4.6, 3.4];
const w = S.welch(s1, s2), pr = S.pairedT(s1, s2), st = S.studentT(s1, s2);
close(w.t, 1.8608, 1e-4, "웰치 t"); close(w.df, 17.776, 1e-3, "웰치 df"); close(w.p, 0.07939, 1e-5, "웰치 p"); close(w.lo, -0.2054832, 1e-6, "웰치 하한"); close(w.hi, 3.3654832, 1e-6, "웰치 상한");
close(pr.t, 4.0621, 1e-4, "대응 t"); close(pr.p, 0.002833, 1e-6, "대응 p"); close(st.p, 0.07919, 1e-5, "스튜던트 p");
const fa = S.anova([s1, s2]); close(fa.F, st.t ** 2, 1e-10, "분산분석 F = t²"); close(fa.p, st.p, 1e-12, "분산분석 p");

/* 비율과 표: 정의식 */
const wl = S.ciProp(1, 10), z2 = 1.959963984540054 ** 2;
close(wl.lo, 0.017876, 1e-6, "윌슨 하한"); close(wl.hi, 0.404150, 1e-6, "윌슨 상한");
for (const e of [wl.lo, wl.hi]) close((0.1 - e) ** 2 / ((e * (1 - e)) / 10), z2, 1e-9, "윌슨 = 스코어 검정의 역");
const ex = S.ciProp(0, 20, 0.95, "exact"); close(ex.hi, 1 - 0.025 ** (1 / 20), 1e-10, "클로퍼–피어슨 0/20");
const ex2 = S.ciProp(7, 20, 0.95, "exact"); close(1 - S.binom.cdf(6, 20, ex2.lo), 0.025, 1e-9, "정확 하한"); close(S.binom.cdf(7, 20, ex2.hi), 0.025, 1e-9, "정확 상한");
const pt = S.propTest(200, 2000, 250, 2000), ct = S.chi2Table([[200, 1800], [250, 1750]]);
close(pt.z ** 2, ct.stat, 1e-9, "z² = χ²"); close(pt.p, ct.p, 1e-12, "비율 검정 p = χ² p");
close(S.chi2Gof([44, 56], [1, 1]).stat, 1.44, 1e-12, "적합도");

/* 만–휘트니: U는 쌍을 직접 세어 확인 */
const mw = S.mannWhitney(s1, s2); let U = 0; s1.forEach((a) => s2.forEach((b) => { U += b > a ? 1 : b === a ? 0.5 : 0; }));
close(mw.U, U, 1e-12, "U"); close(mw.p, 0.06933, 1e-5, "만–휘트니 p (R wilcox.test)");

/* 검정력과 표본 수: 교과서 값 */
assert.equal(S.nMeans(0.5), 63); assert.equal(S.nMeans(0.2), 393); checks += 2;
close(S.powerMeans(0.5, 63), 0.8, 0.01, "검정력"); close(S.powerZ(0), 0.05, 1e-12, "효과 0의 검정력 = α");

/* 다중 비교: R p.adjust 정의와 같은 결과 */
const ps = [0.01, 0.02, 0.03, 0.04, 0.05];
S.bh(ps).forEach((v) => close(v, 0.05, 1e-12, "BH")); S.holm(ps).forEach((v, i) => close(v, [0.05, 0.08, 0.09, 0.09, 0.09][i], 1e-12, "Holm")); close(S.bonferroni(ps)[4], 0.25, 1e-12, "Bonferroni");
assert.deepEqual(S.holm([0.5, 0.01]), [0.5, 0.02]); checks++;

/* 다중 회귀: 정규방정식과 잔차 직교성 */
const r0 = S.rng(3), X = S.range(60, () => [r0.n(), r0.n(2, 3)]), yy = X.map((v) => 1 + 2 * v[0] - 0.5 * v[1] + r0.n(0, 0.7)), m = S.ols(X, yy);
close(S.sum(m.resid), 0, 1e-9, "잔차 합"); [0, 1].forEach((j) => close(S.sum(m.resid.map((e, i) => e * X[i][j])), 0, 1e-8, "잔차 직교"));
const pi = m.predict([0, 2]); assert(pi.plo < pi.lo && pi.hi < pi.phi); checks++;
assert.equal(S.ols(X.map((v) => [v[0], 2 * v[0]]), yy), null); checks++;

/* 로지스틱: 이진 변수 하나면 오즈비가 표의 교차곱과 같고 표준오차는 √Σ1/n */
const lx = [], ly = []; [[0, 0, 30], [0, 1, 10], [1, 0, 15], [1, 1, 25]].forEach(([a, b, n]) => { for (let i = 0; i < n; i++) { lx.push([a]); ly.push(b); } });
const lg = S.logit(lx, ly); assert(lg.converged); checks++;
close(lg.or[1], (30 * 25) / (10 * 15), 1e-8, "오즈비"); close(lg.se[1], Math.sqrt(1 / 30 + 1 / 10 + 1 / 15 + 1 / 25), 1e-8, "로그 오즈비 se");
assert.equal(S.logit([[0], [1], [2], [3]], [0, 0, 1, 1]).converged, false); checks++;

/* 시계열 */
close(S.acf([1, 2, 3, 4, 5], 1)[1], 0.4, 1e-12, "자기상관");
assert.deepEqual(S.movingAverage([1, 2, 3, 4, 5], 3), [null, 2, 3, 4, null]); close(S.movingAverage([1, 2, 3, 4, 5], 4)[2], 3, 1e-12, "짝수 창 이동평균");
assert.deepEqual(S.ses([10, 20], 0.5), [10, 15]); checks += 2;

/* 난수: 평균과 분산이 이론값의 5 표준오차 안에 있는지(시드 고정이라 결과는 늘 같다) */
function moments(label, draw, mean, variance) {
  const n = 40000, x = S.range(n, draw), sd = S.sd(x);
  close(S.mean(x), mean, 5 * Math.sqrt(variance / n), label + " 평균"); close((sd * sd) / variance, 1, 0.12, label + " 분산");
}
const g = S.rng(11);
moments("균등", () => g(), 0.5, 1 / 12); moments("정규", () => g.n(3, 2), 3, 4); moments("지수", () => g.exp(5), 5, 25);
moments("감마", () => g.gamma(2.5, 2), 5, 10); moments("감마(<1)", () => g.gamma(0.4), 0.4, 0.4); moments("베타", () => g.beta(2, 6), 0.25, (2 * 6) / (64 * 9));
moments("포아송 3", () => g.pois(3), 3, 3); moments("포아송 250", () => g.pois(250), 250, 250);
moments("이항 12", () => g.binom(12, 0.3), 3.6, 2.52); moments("이항 5000", () => g.binom(5000, 0.03), 150, 145.5); moments("이항 큰 p", () => g.binom(900, 0.8), 720, 144);
moments("t(12)", () => g.t(12), 0, 1.2); moments("로그정규", () => g.lognormal(0, 0.5), Math.exp(0.125), (Math.exp(0.25) - 1) * Math.exp(0.25));
// 이웃한 시드의 첫 값이 서로 닮지 않아야 한다
const firsts = S.range(4000, (i) => S.rng(i)()); close(S.mean(firsts), 0.5, 0.025, "시드별 첫 값 평균"); close(S.corr(firsts.slice(0, -1), firsts.slice(1)), 0, 0.06, "이웃 시드 상관");
assert.deepEqual(S.sorted(g.shuffle([1, 2, 3, 4])), [1, 2, 3, 4]); assert.equal(new Set(g.sample(S.range(20), 8)).size, 8); checks += 2;
const pm = S.permTest(s1, s2, { B: 20000, seed: 5 }); close(pm.p, 0.0815, 0.012, "순열 검정 p ≈ t 검정 p");
console.log(`stats.js: ${checks} checks passed`);
