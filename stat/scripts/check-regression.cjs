/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("regression");
const f1 = (v) => String(+v.toFixed(1)), neg = (t) => t.replace("-", "−");
// 책 다섯 권
const x = [2, 3, 4, 5, 6], y = [13, 16, 16, 20, 20], m = S.line(x, y), tc = S.t.inv(0.975, 3), sse = S.sum(m.resid.map((v) => v * v));
c.has(x.map((v, i) => `(${v}, ${y[i]})`).join(", "), "자료");
c.near(S.cov(x, y) * 4, 18, 1e-9, "편차의 곱의 합"); c.near(S.variance(x) * 4, 10, 1e-9, "x 편차 제곱합"); c.near(m.b, 1.8, 1e-9, "기울기"); c.near(m.a, 9.8, 1e-9, "절편");
c.has(m.resid.map((v) => neg(v.toFixed(1))).join(", "), "잔차"); c.near(sse, 3.6, 1e-9, "잔차 제곱합"); c.near(S.variance(y) * 4, 36, 1e-9, "총제곱합"); c.near(m.r2, 0.9, 1e-9, "R²"); c.near(m.adjR2, 0.867, 5e-4, "수정 R²");
for (const [da, db] of [[0.1, 0], [0, 0.05], [-0.3, 0.1], [0.5, -0.1]]) c.ok(S.sum(x.map((v, i) => (y[i] - m.a - da - (m.b + db) * v) ** 2)) > sse, "다른 선은 제곱합이 더 크다");
c.near(S.corr(x, y), 0.949, 5e-4, "r"); c.near(S.sd(x), 1.58, 5e-3, "s_x"); c.near(S.sd(y), 3, 1e-9, "s_y"); c.near(0.949 * 0.949, 0.9, 1e-3, "r²");
c.near(m.sigma, 1.095, 5e-4, "잔차 표준오차"); c.near(m.sigma, 1.1, 5e-3, "반올림"); c.near(m.se[1], 0.346, 5e-4, "SE(b)"); c.near(tc, 3.18, 5e-3, "t*");
c.has(`${(m.b - tc * m.se[1]).toFixed(2)}~${(m.b + tc * m.se[1]).toFixed(2)}`, "기울기 구간"); c.has(`t값은 1.8 ÷ 0.346 = ${m.t[1].toFixed(2)}, p값은 ${m.p[1].toFixed(3)}`, "검정");
[0, 1].forEach((k) => c.has([m.coef[k], m.se[k], m.t[k]].map((v) => v.toFixed(2)).concat(m.p[k].toFixed(3), (m.coef[k] - tc * m.se[k]).toFixed(2), (m.coef[k] + tc * m.se[k]).toFixed(2)).join(" "), "계수 표"));
{ const p = m.predict([4]); c.near(p.fit, 17, 1e-9, "예측"); c.has(`17 ± ${(p.hi - p.fit).toFixed(2)}, 즉 15,400~18,600원`, "평균 구간"); c.near(p.lo, 15.4, 0.05, "하한"); c.near(p.hi, 18.6, 0.05, "상한"); c.has(`17 ± ${(p.phi - p.fit).toFixed(2)}, 즉 13,200~20,800원`, "예측구간"); c.near(p.plo, 13.2, 0.05, "하한"); c.near(p.phi, 20.8, 0.05, "상한"); c.near(m.hat[2], 0.2, 1e-9, "h0"); c.near(S.sum(m.hat), 2, 1e-9, "지렛대의 합"); }
c.near(S.line(x.map((v) => v - 4), y).a, 17, 1e-9, "중심화한 절편");
// 그림의 좌표
const fig = (id) => c.html.slice(c.html.indexOf(`id="${id}"`), c.html.indexOf("</figure>", c.html.indexOf(`id="${id}"`)));
x.forEach((v, i) => { const s = Math.abs(m.resid[i]) * 25, X = 60 + (v - 1) * 62, Y = (q) => 285 - (q - 11) * 25;
  c.ok(fig("fig-sq").includes(`cx="${f1(X)}" cy="${f1(Y(y[i]))}" r="6"`), "그림 14-1 점"); c.ok(fig("fig-sq").includes(`width="${f1(s)}" height="${f1(s)}"`), "그림 14-1 정사각형"); });
[2, 4, 6].forEach((v) => c.ok(fig("fig-cond").includes(`cx="${f1(70 + (v - 1) * 110)}" cy="${f1(250 - (9.8 + 1.8 * v - 10) * 17)}"`), "그림 14-2 평균"));
[1, 8].forEach((v) => { const p = m.predict([v]); ["lo", "hi", "plo", "phi"].forEach((k) => c.ok(fig("fig-band").includes(`${f1(70 + (v - 1) * 94)} ${f1(270 - p[k] * 6.6)}`), `그림 14-4 x=${v} ${k}`)); });
// 영향력: 관측을 실제로 빼고 다시 맞춘 결과와 비교
const inf = c.fn("influence"), bx = [2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5], by = [0.3, -0.4, 0.5, -0.2, -0.5, 0.4, 0.2, -0.3].map((e, i) => 1 + 0.8 * bx[i] + e);
for (const [px, py] of [[3.75, 8], [9, 8.2], [9, 2]]) {
  const xs = bx.concat(px), ys = by.concat(py), q = inf(xs, ys), ref = S.line(xs, ys);
  xs.forEach((_, i) => { const r = S.line(xs.filter((_, k) => k !== i), ys.filter((_, k) => k !== i)), d = S.sum(xs.map((v, k) => (ref.fitted[k] - r.a - r.b * v) ** 2)) / (2 * ref.sigma ** 2); c.near(q.D[i], d, 1e-9, "쿡의 거리"); c.near(q.h[i], ref.hat[i], 1e-9, "지렛대"); });
  c.ok(fig("fig-lev").includes(`지렛대 ${q.h[8].toFixed(2)} · 쿡의 거리 ${q.D[8].toFixed(2)}`), "그림 14-3 값");
}
{ const r = S.line(bx, by); c.near(inf(bx.concat(9), by.concat(r.a + 9 * r.b)).D[8], 0, 1e-12, "점선 위에 놓으면 0"); c.ok(S.line(bx.concat(9), by.concat(2)).b < 0.05, "오르는 관계가 사라진다"); c.ok(inf([1, 1, 1, 1], [1, 2, 3, 4]) === null, "x가 모두 같을 때"); c.ok(inf([1, 1, 1, 5], [1, 2, 3, 9]).D.slice(0, 3).every(Number.isFinite), "지렛대가 1인 점이 있을 때"); }
// 기울기의 표본분포
const sim = c.fn("slopeSim");
for (const [n, sg, sx] of [[5, 2, 1], [20, 2, 1], [20, 4, 1], [20, 2, 2], [200, 5, 0.5]]) { const o = sim(S.rng(4), n, sg, sx, 4000); c.near(o.se, sg / (sx * Math.sqrt(n - 1)), 1e-9, "공식"); c.near(S.sd(o.b) / o.se, 1, 0.04, "모의실험의 표준편차"); c.near(S.mean(o.b), 1.8, 4 * o.se / Math.sqrt(4000), "기울기의 평균"); c.near(o.cover, 0.95, 0.015, "포함 비율"); }
// 잔차 진단
const gen = c.fn("diagData"), sf = c.fn("slopeFit"), cov = c.fn("slopeCoverage", ["diagData", "slopeFit"]);
{ const d = gen(S.rng(3), 40, "hetero"), o = S.line(d.x, d.y), q = sf(d.x, d.y), mx = S.mean(d.x), sxx = S.sum(d.x.map((v) => (v - mx) ** 2)); c.near(q.b, o.b, 1e-9, "기울기"); c.near(q.se, o.se[1], 1e-9, "표준오차");
  c.near(q.hc3, Math.sqrt(S.sum(d.x.map((v, i) => ((v - mx) * o.resid[i] / (1 - o.hat[i])) ** 2))) / sxx, 1e-9, "HC3"); }
for (const seed of [1, 2, 3]) {
  const q = (k) => cov(S.rng(seed), 120, k, 1000), a = q("ok"), h = q("hetero"), t = q("time"), z = q("tail");
  c.near(a.usual, 0.95, 0.025, "가정이 맞을 때"); c.near(z.usual, 0.95, 0.025, "두꺼운 꼬리"); c.near(h.usual, 0.65, 0.07, "이분산"); c.ok(h.robust > 0.9, "HC3이 이분산을 고친다"); c.near(t.usual, 0.65, 0.07, "시간 의존"); c.ok(t.robust < 0.75, "HC3은 시간 의존을 고치지 못한다");
}
for (let seed = 1; seed <= 12; seed++) { const a = gen(S.rng(seed), 120, "curve"), b = gen(S.rng(seed), 120, "ok"), l = S.line(a.x, a.y), o = S.range(120).sort((i, j) => a.x[i] - a.x[j]), avg = (ix) => S.mean(ix.map((i) => l.resid[i]));
  c.ok(l.r2 > S.line(b.x, b.y).r2 && l.r2 > 0.8, "곡선의 R²가 더 높고 0.8을 넘는다"); c.ok(avg(o.slice(0, 20)) > 0 && avg(o.slice(100)) > 0 && avg(o.slice(45, 75)) < 0, "잔차가 U자 모양"); }
// 신뢰띠와 예측띠
const tm = c.fn("trueMean");
{ c.ok(S.linspace(2, 6, 9).every((v) => tm(v, "line") === tm(v, "bent")) && tm(10, "line") > tm(10, "bent"), "자료 범위에서는 두 관계가 같다");
  const go = (seed, n, x0, kind) => { const r = S.rng(seed), xs = S.range(500, () => 2 + 4 * r()), z = S.range(500, () => r.n()), u = xs.slice(0, n), p = S.line(u, u.map((v, i) => tm(v, kind) + 2 * z[i])).predict([x0]), mu = tm(x0, kind); return { p, hit: S.norm.cdf(p.phi, mu, 2) - S.norm.cdf(p.plo, mu, 2) }; };
  for (let seed = 5; seed <= 16; seed++) { c.ok(go(seed, 50, 10, "bent").hit < 0.5 && go(seed, 500, 10, "bent").hit < 0.1, `시드 ${seed}: 외삽하면 대부분 벗어난다`); const a = go(seed, 20, 4, "line").p, b = go(seed, 500, 4, "line").p; c.ok(b.hi - b.lo < (a.hi - a.lo) * 0.35, "신뢰구간은 크게 좁아진다"); c.near((b.phi - b.plo) / 2, 1.96 * 2, 0.35, "예측구간은 1.96σ 근처"); }
  c.near(1.96 * 2, 3.9, 0.05, "약 3.9");
  const r = S.rng(2); let hit = 0; for (let k = 0; k < 3000; k++) { const u = S.range(12, () => 2 + 4 * r()), p = S.line(u, u.map((v) => tm(v, "line") + 2 * r.n())).predict([5]), v = tm(5, "line") + 2 * r.n(); if (v >= p.plo && v <= p.phi) hit++; } c.near(hit / 3000, 0.95, 0.016, "예측구간의 포함 비율"); }
// 로그 변환
c.has(`${((Math.exp(0.05) - 1) * 100).toFixed(1)}% 크다`, "b=0.05"); c.has(`${((Math.exp(0.5) - 1) * 100).toFixed(1)}% 크다`, "b=0.5"); c.near(20 * Math.log(1.01), 0.2, 0.002, "수준–로그"); c.has(`= ${(1.1 ** -1.2).toFixed(3)} → ${((1 - 1.1 ** -1.2) * 100).toFixed(1)}% 작다`, "탄력성"); c.near(28000 / 22000, 1.27, 5e-3, "1.27배"); c.near(Math.exp(0.3), 1.35, 5e-3, "퀴즈"); c.near((Math.exp(0.3) - 1) * 100 - 30, 5, 0.1, "5%p 차이"); c.ok(120 + 8 === 128, "퀴즈: 128만 원");
const lf = c.fn("logFit");
{ const back = [], mean = []; for (let seed = 1; seed <= 40; seed++) { const r = S.rng(seed), b = S.range(300, () => [5 + 35 * r(), r.n()]), xs = b.map((v) => v[0]), ys = b.map((v) => 100 * (v[0] / 15) ** -1.2 * Math.exp(0.7 * v[1])), f = lf(xs, ys, "xy"); back.push(f.back(15)); mean.push(f.mean(15)); c.near(f.b, -1.2, 0.3, "탄력성 추정"); c.near(f.back(15), 100, 20, "되돌린 값은 중앙값 근처"); c.ok(f.mean(15) > f.back(15) * 1.15, "보정값이 더 크다"); if (seed <= 8) c.ok(lf(xs, ys, "none").back(40) < 100 * (40 / 15) ** -1.2, "변환하지 않으면 비싼 책을 너무 낮게 예측한다"); }
  c.near(S.mean(back), 100, 3, "중앙값 100"); c.near(S.mean(mean), 100 * Math.exp(0.245), 4, "평균 128"); }
c.done();
