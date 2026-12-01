/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("timeseries");
const f1 = (v) => String(+v.toFixed(1)), fig = (id) => c.html.slice(c.html.indexOf(`id="${id}"`), c.html.indexOf("</figure>", c.html.indexOf(`id="${id}"`)));
// 달력 효과
c.has(`전월보다 ${((1 - 11480 / 12400) * 100).toFixed(1)}% 줄었다`, "총주문"); c.ok(12400 / 31 === 400 && 11480 / 28 === 410, "하루 평균"); c.has(`오히려 ${((410 / 400 - 1) * 100).toFixed(1)}% 늘었다`, "하루 평균의 변화"); c.ok(364 === 52 * 7, "52주");
// 이동평균
{ const y = S.range(30, (i) => (i < 14 ? 300 : 400)), tr = y.map((_, i) => (i >= 6 ? S.mean(y.slice(i - 6, i + 1)) : null)), ce = S.movingAverage(y, 7), X = (d) => f1(70 + (d - 1) * 23), Y = (v) => f1(230 - (v - 280) * 1.4);
  c.has(`끝점 기준 7일 평균은 ${Math.round(tr[14])}건`, "15일째 끝점 평균"); c.ok(tr[20] === 400 && tr[19] < 400, "21일째"); c.ok(ce[17] === 400 && ce[16] < 400, "18일째"); c.ok(ce[10] === 300 && ce[11] > 300, "12일째부터");
  [7, 14, 15, 18, 21, 30].forEach((d) => c.ok(fig("fig-ma").includes(`${X(d)} ${Y(tr[d - 1])}`), `끝점 평균 ${d}일`)); [4, 12, 15, 18, 27].forEach((d) => c.ok(fig("fig-ma").includes(`${X(d)} ${Y(ce[d - 1])}`), `가운데 평균 ${d}일`)); }
[[7, 3], [28, 13.5]].forEach(([w, d]) => { const y = S.range(60, (i) => 5 * i); c.near((y[50] - S.mean(y.slice(51 - w, 51))) / 5, d, 1e-9, `${w}일 평균의 지연`); });
// 분해
const os = c.fn("orderSeries"), dec = c.fn("decompose");
{ const right = [];
  for (let s = 1; s <= 60; s++) {
    const go = (k, m, g = 1.2) => S.acf(dec(os(S.rng(s), 182, k, g, 0.3), m).resid.filter((v) => v != null), 7)[7], bad = go("mul", "add"), good = go("mul", "mul");
    c.ok(bad > 0.1 && bad - good > 0.15, `시드 ${s}: 맞는 방식으로 바꾸면 7일 간격 자기상관이 크게 낮아진다`); c.ok(Math.abs(go("mul", "add", 0) - go("mul", "mul", 0)) < 0.1, "성장이 0이면 비슷하다"); right.push(good);
  }
  c.near(S.mean(right), 0, 0.06, "맞는 방식에서는 평균적으로 0에 가깝다"); }
{ const y = os(S.rng(2), 182, "add", 1.2, 0.3), a = dec(y, "add"), b = dec(y, "mul"); c.ok(a.trend.filter((v) => v == null).length === 6, "양 끝 3일씩"); c.near(S.sum(a.season), 0, 1e-9, "가법의 합"); c.near(S.mean(b.season), 1, 1e-9, "승법의 평균");
  [10, 60, 170].forEach((i) => { c.near(a.trend[i] + a.season[i % 7] + a.resid[i], y[i], 1e-9, "가법을 다시 합치기"); c.near(b.trend[i] * b.season[i % 7] * b.resid[i], y[i], 1e-9, "승법을 다시 곱하기"); c.near(a.trend[i], S.mean(y.slice(i - 3, i + 4)), 1e-9, "이동평균"); }); }
// 자기상관
const ar = c.fn("arSeries"), cov = c.fn("arCoverage");
c.near(100 * 0.4 / 1.6, 25, 1e-9, "유효 표본 25개"); c.near(Math.sqrt(1.6 / 0.4), 2, 1e-9, "표준오차 두 배"); c.near(900 * 0.2 / 1.8, 100, 1e-9, "퀴즈: 100개"); c.near(1 / Math.sqrt(1.8 / 0.2), 1 / 3, 1e-9, "퀴즈: 1/3");
{ const r = S.rng(3), m = S.range(6000, () => S.mean(ar(r, 100, 0.6))); c.near(S.variance(m), 1 / 25, 0.003, "평균의 분산은 1/n_eff 근처"); const x = ar(S.rng(5), 60000, 0.6), a = S.acf(x, 3); [1, 2, 3].forEach((k) => c.near(a[k], 0.6 ** k, 0.02, "ACF = φ^k")); }
for (const s of [1, 2, 3]) {
  const q = (n, p) => cov(S.rng(s), n, p, 1000);
  c.near(q(100, 0).usual, 0.95, 0.025, "독립"); c.near(q(100, 0.6).usual, 0.67, 0.05, "φ=0.6의 포함 비율"); c.near(q(500, 0.6).usual, 0.67, 0.05, "n을 늘려도 그대로"); c.ok(q(100, 0.6).adjusted > 0.87, "보정하면 나아진다"); c.near(q(100, 0.9).usual, 0.32, 0.06, "φ=0.9"); c.ok(q(50, 0.9).adjusted < 0.85, "φ가 크고 n이 작으면 부족"); c.ok(q(100, -0.5).usual > 0.98, "음의 자기상관은 너무 넓다");
}
{ const r = S.rng(9); c.ok(S.mean(S.range(500, () => S.acf(ar(r, 50, 0.6), 1)[1])) < 0.58, "표본 자기상관은 작은 쪽으로 치우친다"); const w = S.range(4000, () => { let v = 0; for (let t = 0; t < 25; t++) v += r.n(); return v; }); c.near(S.variance(w), 25, 2, "확률보행의 분산 tσ²"); }
// 지수평활
c.near(0.3 * 440 + 0.7 * 400, 412, 1e-9, "412건"); c.near(S.ses([400, 440], 0.3)[1], 412, 1e-9, "Stats.ses와 같다"); c.near(0.3 * 0.7, 0.21, 1e-12, "무게"); c.near(0.3 * 0.49, 0.147, 1e-12, "무게");
const lv = c.fn("levelSeries"), se = c.fn("sesError"), G = S.range(20, (i) => (i + 1) / 20);
{ let naive = 0, step = 0; for (let s = 1; s <= 20; s++) { const pick = (k) => { const y = lv(S.rng(s), 200, k), e = G.map((a) => se(y, a, 20, 120)), l = G.map((a) => se(y, a, 120, 200)), i = e.indexOf(Math.min(...e)); return { y, a: G[i], l, i }; }, f = pick("flat"), d = pick("drift"), q = pick("step");
    c.ok(f.a <= 0.3 && f.l[f.i] < f.l[19], "일정하면 작은 α"); if (d.l[d.i] < d.l[19]) naive++; if (G[q.l.indexOf(Math.min(...q.l))] > q.a) step++; c.near(d.l[19], S.mean(S.range(80, (i) => Math.abs(d.y[120 + i] - d.y[119 + i]))), 1e-9, "α=1은 마지막 값"); }
  c.ok(naive >= 17, `천천히 변하면 대체로 마지막 값보다 낫다(${naive}/20)`); c.ok(step >= 17, `바뀐 뒤에는 대개 더 큰 α가 낫다(${step}/20)`); }
{ const y = lv(S.rng(1), 200, "step"), z = y.slice(); for (let i = 151; i < 200; i++) z[i] += 999; c.ok(S.ses(y, 0.3)[149] === S.ses(z, 0.3)[149], "미래의 값은 예측에 들어가지 않는다"); }
// 예측오차의 표준편차
{ const g = [(h) => Math.sqrt(h), (h) => Math.sqrt(1 + (h - 1) * 0.09), (h) => Math.sqrt((1 - 0.7 ** (2 * h)) / (1 - 0.49))]; g.forEach((q, k) => { c.near(q(1), 1, 1e-12, "하루 뒤는 σ"); [1, 7, 28].forEach((h) => c.ok(fig("fig-horizon").includes(`${f1(70 + (h - 1) * 24.8)} ${f1(250 - q(h) * 40)}`), `그림 16-2 곡선 ${k} h=${h}`)); }); c.near(g[2](28), 1.4, 5e-3, "1.40σ");
  const r = S.rng(4), e = S.range(20000, () => { let v = 0; for (let j = 0; j < 7; j++) v = 0.7 * v + r.n(); return v; }); c.near(S.sd(e), g[2](7), 0.02, "AR(1) 7일 뒤 모의실험");
  const e2 = S.range(20000, () => { let l = 0, y = 0; for (let j = 0; j < 7; j++) { const z = r.n(); y = l + z; l += 0.3 * z; } return y; }); c.near(S.sd(e2), g[1](7), 0.02, "지수평활 7일 뒤 모의실험"); }
// 평가 방법
const sp = c.fn("splitEval");
{ const go = (seed, h, n = 60) => { const r = S.rng(seed), a = S.range(n, () => sp(r, 300, h, 5, 40)); return { a, m: ["random", "rolling", "future"].map((k) => S.mean(a.map((v) => v[k]))) }; };
  const big = go(77, 14, 600).m; c.near(big[0], 8, 0.5, "무작위 분할 약 8건"); c.near(big[1], 14, 0.5, "시작점 옮기기 약 14건"); c.near(big[2], 14, 0.5, "실제 미래 약 14건");
  for (const s of [1, 2, 3, 4]) { const a = go(s, 14).m, b = go(s, 28).m, d = go(s, 1).m; c.ok(a[0] < 0.7 * a[2] && Math.abs(a[1] / a[2] - 1) < 0.15, `시드 ${s}: 시작점 옮기기는 실제와 비슷`); c.ok(b[2] > a[2] && a[2] > d[2] && b[1] > a[1] && a[1] > d[1], "기간이 길수록 커진다"); c.ok(Math.abs(b[0] - d[0]) < 0.3, "무작위 분할은 거의 그대로"); } }
// 오차 지표
{ const act = [100, 120, 80, 10], fc = [110, 100, 90, 30], e = act.map((v, i) => v - fc[i]), mae = S.mean(e.map(Math.abs)); c.has(`오차는 ${e.join(", ").replace(/-/g, "−")}이다`, "오차"); c.has(`${mae.toFixed(1)}건`, "MAE"); c.has(`${Math.sqrt(S.mean(e.map((v) => v * v))).toFixed(1)}건`, "RMSE"); c.has(`${(S.mean(e.map((v, i) => Math.abs(v) / act[i])) * 100).toFixed(1)}%나 되는`, "MAPE"); c.near(mae / 20, 0.75, 1e-12, "MASE"); c.near(Math.abs(e[3]) / act[3], 2, 1e-12, "200%"); c.near(50 / 100, 0.5, 1e-12, "과대 예측"); c.has(`${((50 / 150) * 100).toFixed(1)}%다`, "과소 예측"); }
// 관리도
const cr = c.fn("controlRun");
c.near(3 / 1.128, 2.66, 5e-3, "2.66"); c.near(200 * S.norm.sf(3), 0.27, 5e-3, "0.27%"); c.near(Math.sqrt(0.4), 0.63, 5e-3, "0.63σ"); c.near(3 * Math.sqrt(0.4), 1.9, 5e-3, "±1.9σ"); c.near(200 * S.norm.sf(3 * Math.sqrt(0.4)), 5.8, 0.05, "5.8%");
for (const s of [1, 2, 3]) { const go = (p, d) => { const r = S.rng(s); return S.range(1000, () => cr(r, p, d)); }, fa = (o) => S.mean(o.map((v) => v.before)) / 30; c.near(fa(go(0, 0)), 0.006, 0.0025, "φ=0 오경보율"); c.near(fa(go(0.6, 0)), 0.08, 0.012, "φ=0.6 오경보율"); c.ok(S.mean(go(0.6, 0).map((v) => v.hi - v.lo)) < 0.7 * S.mean(go(0, 0).map((v) => v.hi - v.lo)), "한계가 좁아진다"); }
{ const o = cr(S.rng(5), 0, 2), b = o.x.slice(0, 40), mr = S.mean(b.slice(1).map((v, i) => Math.abs(v - b[i]))); c.near(o.hi, S.mean(b) + 2.66 * mr, 1e-9, "관리 상한"); c.near(o.mean, S.mean(b), 1e-9, "기준 평균"); }
// 그림 16-4
{ const e = [4, -5, 3, -2, 5, -4, 2, -3, -1, 4, -4, 1, -3, 5, -2, 3, -5, 2, 4, -1, -4, 3, -2, 0], y = e.map((v, i) => 330 + 5 * i + v), a = S.mean(y.slice(0, 12)), b = S.mean(y.slice(12)), l = S.line(S.range(12), y.slice(0, 12)), gap = S.mean(y.slice(12).map((v, i) => v - l.a - l.b * (12 + i)));
  c.has(`${a} → ${b}`, "전후 평균"); c.has(`전후 평균의 차이: +${b - a}건`, "차이"); c.has(`약 +${gap.toFixed(1)}건`, "추세와의 차이"); y.forEach((v, i) => c.ok(fig("fig-policy").includes(`cx="${f1(84 + i * 27)}" cy="${f1(250 - (v - 300) * 1.2)}"`), "그림 16-4 점")); }
c.done();
