/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("correlation");
const f2 = (v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2).replace("-", "−");
// 고객 다섯 명
const x = [2, 4, 6, 8, 10], y = [1, 3, 2, 5, 4];
x.forEach((v, i) => c.has(`${v} ${y[i]} ${f2(v - 6).replace(".00", "")} ${f2(y[i] - 3).replace(".00", "")} ${(v - 6) * (y[i] - 3)}`, "편차 표"));
c.ok(S.mean(x) === 6 && S.mean(y) === 3 && S.cov(x, y) === 4, "평균과 공분산");
c.has(`4 ÷ (${f2(S.sd(x))} × ${f2(S.sd(y))}) = ${f2(S.corr(x, y))}`, "상관계수");
// 그림 13-1: X = 60 + 26.667x, Y = 270 − 41.667y
x.forEach((v, i) => c.ok(c.html.includes(`cx="${+(60 + v * 80 / 3).toFixed(1)}" cy="${+(270 - y[i] * 125 / 3).toFixed(1)}" r="6"`), `그림 13-1 점 ${i + 1}`));
c.near(106.7 * 83.3 / (80 / 3 * 125 / 3), 8, 0.01, "그림 13-1 넓이 8"); c.near(53.3 * 83.3 / (80 / 3 * 125 / 3), 4, 0.01, "넓이 4"); c.near(106.7 * 41.7 / (80 / 3 * 125 / 3), 4, 0.01, "넓이 4");
// 그림 13-2: 화면 좌표에서 다시 계산한다(세로축은 뒤집힌다)
const fig = (id) => c.html.slice(c.html.indexOf(`id="${id}"`), c.html.indexOf("</figure>", c.html.indexOf(`id="${id}"`)));
const groups = (id) => fig(id).split("<g").map((g) => [...g.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="5"/g)].map((m) => [+m[1], -m[2]])).filter((g) => g.length);
const rOf = (g) => S.corr(g.map((p) => p[0]), g.map((p) => p[1])), bOf = (g) => S.line(g.map((p) => p[0]), g.map((p) => p[1])).b;
const four = groups("fig-four");
c.ok(four.length === 4, "산점도 네 개"); [0.93, 0.93, 0, 0.89].forEach((v, i) => { c.near(rOf(four[i]), v, 0.005, `그림 13-2 상관 ${i + 1}`); c.ok(fig("fig-four").includes(`r = ${v.toFixed(2)}`), "상관 표기"); });
c.ok(bOf(four[0]) / bOf(four[1]) > 3, "기울기는 3배 넘게 다르다");
c.near(rOf(four[3].slice(0, 9)), 0, 1e-9, "왼쪽 아래 점 아홉 개의 상관 0");
const sp = (g) => S.spearman(g.map((p) => p[0]), g.map((p) => p[1]));
c.has(`스피어만 상관은 ${f2(sp(four[3]))}다`, "극단값 자료의 스피어만"); c.near(sp(four[2]), 0, 1e-9, "U자 자료의 스피어만");
// 점 끌기의 배치(‘치솟는 곡선’)
{ const sc = c.fn("safeCorr"), bx = [10, 20, 30, 40, 50, 60, 70, 80, 90], m = sc(bx, bx.map((v) => 2 + 0.11 * Math.exp(v / 13.5)));
  c.ok(m.r < 0.95 && Math.abs(m.rho - 1) < 1e-9, "단조 곡선: 피어슨 < 1, 스피어만 = 1"); c.ok(2 + 0.11 * Math.exp(90 / 13.5) <= 100, "화면 안"); c.ok(sc([1, 1], [1, 2]) === null && sc([1], [1]) === null, "계산할 수 없는 경우");
  const ox = [10, 20, 30].flatMap((v) => [v, v, v]), oy = [10, 20, 30, 10, 20, 30, 10, 20, 30]; c.ok(sc(ox.concat(95), oy.concat(95)).r > 0.8 && sc(ox.concat(5), oy.concat(95)).r < 0, "극단값을 왼쪽 위로 옮기면 부호가 바뀐다"); }
// 범위 제한과 희석
const rr = c.fn("restrictedR");
c.has(`\\(\\rho = 0.6\\)은 약 ${f2(rr(0.6, 0.3))}이 된다`, "범위 제한"); c.ok(rr(0.6, 1) === 0.6 && rr(0, 0.3) === 0, "양 끝");
{ const k = S.norm.inv(0.7), l = S.norm.pdf(k) / 0.3; c.near(Math.sqrt(1 + k * l - l * l), 0.51, 0.005, "u"); }
for (const [rho, q] of [[0.6, 0.3], [0.9, 0.1]]) { const r = S.rng(8), a = [], b = [], cut = S.norm.inv(1 - q); for (let i = 0; i < 400000; i++) { const u = r.n(); if (u > cut) { a.push(u); b.push(rho * u + Math.sqrt(1 - rho * rho) * r.n()); } } c.near(S.corr(a, b), rr(rho, q), 0.012, "모의실험과 비교"); }
c.has(`관측되는 상관은 약 ${f2(0.6 * Math.sqrt(0.8 * 0.7))}다`, "희석");
// 피셔 z
const fisher = (r, n) => { const z = Math.atanh(r), se = 1 / Math.sqrt(n - 3), q = S.norm.inv(0.975) * se; return [z, se, z - q, z + q, Math.tanh(z - q), Math.tanh(z + q)]; };
{ const f = fisher(0.5, 30); c.near(f[0], 0.549, 5e-4, "z"); c.near(f[1], 0.192, 5e-4, "SE"); c.has(`양 끝 ${f[2].toFixed(3)}와 ${f[3].toFixed(3)}을`, "z 구간"); }
[10, 30, 100, 1000].forEach((n) => { const f = fisher(0.5, n); c.has(`${f2(f[4])}~${f2(f[5])}`, `n=${n}`); });
{ const r = S.rng(5); let hit = 0; for (let k = 0; k < 4000; k++) { const a = [], b = []; for (let i = 0; i < 30; i++) { const u = r.n(); a.push(u); b.push(0.5 * u + Math.sqrt(0.75) * r.n()); } const f = fisher(S.corr(a, b), 30); if (f[4] <= 0.5 && f[5] >= 0.5) hit++; } c.near(hit / 4000, 0.95, 0.012, "피셔 구간의 포함 비율"); }
// 그림 13-3: 반 안의 상관은 양수, 반 평균끼리는 음수
{ const g = groups("fig-eco"); c.ok(g.length === 4 && g.every((v) => v.length === 5), "반 4개 × 5명"); g.forEach((v) => c.near(rOf(v), 0.96, 0.005, "반 안의 상관"));
  const m = g.map((v) => [S.mean(v.map((p) => p[0])), S.mean(v.map((p) => p[1]))]); c.near(rOf(m), -0.99, 0.005, "반 평균의 상관"); m.forEach((p) => c.ok(fig("fig-eco").includes(`M${+p[0].toFixed(1)} ${+(-p[1] - 9).toFixed(1)} l9 9`), "반 평균의 위치")); }
// 무관한 시계열
{ const ps = c.fn("pairSeries"), d = c.fn("diffBy");
  const run = (n, kind, k, seed) => { const r = S.rng(seed), m = n - k, t = S.t.inv(0.975, m - 2), v = S.range(800, () => { const p = ps(r, n, kind); return S.corr(d(p.a, k), d(p.b, k)); }); return { mean: S.mean(v), big: v.filter((q) => Math.abs(q) > 0.5).length / 800, sig: v.filter((q) => Math.abs(q) * Math.sqrt((m - 2) / (1 - q * q)) > t).length / 800 }; };
  for (const seed of [1, 2]) {
    const w = run(120, "walk", 0, seed), w3 = run(300, "walk", 0, seed), w1 = run(120, "walk", 1, seed), s1 = run(120, "week", 1, seed), s7 = run(120, "week", 7, seed), t1 = run(120, "trend", 1, seed);
    c.near(w.big, 0.4, 0.06, "확률보행 |r| > 0.5"); c.near(w.sig, 0.79, 0.05, "확률보행 잘못된 유의"); c.ok(w3.sig > w.sig && Math.abs(w3.big - 0.4) < 0.06, "길어져도 줄지 않는다");
    c.near(w1.sig, 0.05, 0.025, "차분하면 5% 안팎"); c.near(w1.mean, 0, 0.02, "차분한 평균 상관"); c.ok(s1.mean > 0.35, "요일 효과는 전날 차이에도 남는다"); c.near(s7.mean, 0, 0.02, "7일 차분"); c.ok(s7.sig > 0.07, "7일 차분의 유의 비율 > 5%"); c.near(t1.mean, 0, 0.02, "추세 차분"); c.near(t1.sig, 0.1, 0.03, "추세 차분의 유의 비율");
  }
  c.near(S.corr(ps(S.rng(28), 120, "walk").a, ps(S.rng(28), 120, "walk").b), 0.86, 0.005, "처음 보이는 쌍"); }
// 평균으로의 회귀: 실력과 운
const l10 = S.norm.pdf(S.norm.inv(0.1)) / 0.1, l20 = S.norm.pdf(S.norm.inv(0.2)) / 0.2;
c.near(10 * l10 * 0.5, 8.8, 0.05, "실력·운 8.8점"); c.ok(c.text.includes(`${(70 + 10 * l10).toFixed(1)}점`) && c.text.includes(`${(70 + 5 * l10).toFixed(1)}점`), "87.5점과 78.8점"); c.near(5 * l10 * 20, 175.5, 0.05, "그림 13-5 너비");
{ const r = S.rng(6), a = [], b = []; for (let i = 0; i < 1000000; i++) { const s = r.n(0, Math.sqrt(50)); a.push(70 + s + r.n(0, Math.sqrt(50))); b.push(70 + s + r.n(0, Math.sqrt(50))); } const cut = S.quantile(a, 0.9); let k = 0, t = 0; a.forEach((v, i) => { if (v >= cut) { k++; t += b[i]; } }); c.near(t / k, 70 + 5 * l10, 0.15, "2차 평균(표준오차 약 0.03)"); }
// 매장 교육
c.near(100 * l20, 140, 0.5, "첫 달 140만 원 낮음"); c.near(50 * l20, 70, 0.5, "자연스럽게 70만 원 오름");
{ const tr = c.fn("storeTrial"); for (const seed of [1, 2, 3]) for (const e of [0, 50]) { const r = S.rng(seed), t = S.range(500, () => tr(r, 0.5, e)); c.near(S.mean(t.map((v) => v.dT)) - e, 70, 5, "전후 비교의 치우침"); c.near(S.mean(t.map((v) => v.dT - v.dC)), e, 5, "대조군 비교"); }
  const one = tr(S.rng(1), 1, 0); c.near(one.dT, 0, 1e-9, "상관 1이면 회귀 없음"); c.ok(one.T.length === 20 && one.C.length === 20, "20곳씩");
  for (let s = 1; s <= 12; s++) { const o = tr(S.rng(s), 0.5, 0); c.ok(o.dT > 0 && o.dC > 0, `시드 ${s}: 효과가 0이어도 두 집단 모두 오른다`); } }
c.near(0.4 * 20, 8, 1e-12, "퀴즈: 8점");
c.done();
