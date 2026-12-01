/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("sampling");
const pc = (v, d = 1) => (v * 100).toFixed(d) + "%", n0 = (v) => Math.round(v).toLocaleString("en-US"), f1 = (v) => (Math.round(v * 10) / 10).toString();
// 추출 방법
const pop = c.fn("mtPop"), draw = c.fn("mtDraw"), R = {};
for (const h of ["srs", "strat", "clus", "sys"]) { const r = S.rng(4); for (let i = 0; i < 30; i++) { const k = draw(h, r); c.ok(k.length === 60 && new Set(k).size === 60 && Math.min(...k) >= 0 && Math.max(...k) < 600, `${h} 표본 60가구`); } }
{ const r = S.rng(6), k = draw("strat", r); c.ok(S.range(6, (b) => k.filter((i) => Math.floor((i % 30) / 5) === b).length).every((v) => v === 10), "층마다 10가구"); const g = draw("clus", r); c.ok(new Set(g.map((i) => Math.floor((i % 30) / 5) + 6 * Math.floor(Math.floor(i / 30) / 4))).size === 3, "블록 3개"); c.ok(new Set(draw("sys", r).map((i) => i % 10)).size === 1, "10집 간격"); }
{ const hit = new Array(600).fill(0), r = S.rng(8); for (const h of ["srs", "strat", "clus", "sys"]) { hit.fill(0); for (let i = 0; i < 4000; i++) draw(h, r).forEach((k) => hit[k]++); c.ok(hit.every((v) => Math.abs(v / 4000 - 0.1) < 0.025), `${h}: 모든 가구의 추출확률 10%`); } }
for (const k of ["mix", "area", "wave"]) { const v = pop(k, 11), mu = S.mean(v), r = S.rng(77); R[k] = {}; for (const h of ["srs", "strat", "clus", "sys"]) { const e = S.range(1000, () => S.mean(draw(h, r).map((i) => v[i]))); c.near(S.mean(e), mu, 5 * S.sd(e) / Math.sqrt(1000), `${k}/${h} 편향 없음`); R[k][h] = S.sd(e); } }
c.ok(R.area.strat < 0.7 * R.area.srs && R.area.clus > 2.5 * R.area.srs && R.area.sys > 1.5 * R.area.srs, "동네마다 다를 때"); c.ok(R.wave.sys > 5 * R.wave.srs, "주기와 계통추출"); c.ok(Math.max(...Object.values(R.mix)) < 1.5 * Math.min(...Object.values(R.mix)), "골고루 섞이면 비슷하다");
{ const v = pop("mix", 11); c.near(R.mix.srs, (S.sd(v) / Math.sqrt(60)) * Math.sqrt(1 - 60 / 600), 0.1, "단순무작위의 이론 표준오차"); }
// 편향
c.near(Math.sqrt(0.25 / 2.4e6) * 100, 0.03, 0.003, "240만 명의 표준오차"); c.has("약 0.03%포인트", "표준오차 표기");
c.near((0.6 * 0.05) / (0.6 * 0.05 + 0.4 * 0.15), 1 / 3, 1e-12, "응답자 중 만족"); c.near(0.6 * 0.05 + 0.4 * 0.15, 0.09, 1e-12, "분모");
const neff = (k, n = 2.4e6) => { const q = 1 / (1 + k); return 0.25 / ((q - 0.5) ** 2 + (q * (1 - q)) / n); };
c.has(`≈ ${pc(1 / 2.1)}로 약 ${((0.5 - 1 / 2.1) * 100).toFixed(1)}%포인트`, "1.1배"); c.near(0.25 / (0.5 - 1 / 2.1) ** 2, 441, 0.5, "441명"); c.near(neff(1.1), 441, 0.5, "시뮬레이터의 값"); c.near(neff(1.2), 121, 0.5, "121명"); c.ok(neff(1) > 2.3e6, "편향이 없으면 큰 조사가 이긴다");
{ const r = S.rng(2), e = S.range(500, () => r.binom(2.4e6, 1 / 2.1) / 2.4e6 - 0.5), g = S.range(500, () => r.binom(1000, 0.5) / 1000 - 0.5), rm = (x) => Math.sqrt(S.mean(x.map((v) => v * v))); c.ok(rm(e) > rm(g), "작은 무작위 조사가 이긴다"); c.near(rm(e) ** 2, S.mean(e) ** 2 + S.variance(e, 0), 1e-12, "MSE = 편향² + 분산"); }
// 표준오차
const q = (28 / 22) ** 2, sg = Math.sqrt(Math.log(q)), sd = 28000 * Math.sqrt(q - 1), skew = (q + 2) * Math.sqrt(q - 1);
c.near(sd, 22000, 100, "표준편차"); c.near(sd / 10, 2200, 10, "100건"); c.near(sd / 20, 1100, 5, "400건");
const se = c.fn("seSim"); for (const n of [20, 100, 400]) { const o = se(n, 4000, S.rng(3), Math.log(22000), sg); c.near(o.se / (sd / Math.sqrt(n)), 1, 0.05, `표준오차 n=${n}`); c.ok(o.sd < sd * 1.02 && o.sd > sd * 0.85, "표본 표준편차의 평균"); }
// 중심극한정리
c.near(skew, 2.85, 0.005, "왜도"); c.near(skew / Math.sqrt(30), 0.52, 0.005, "30건 평균의 왜도"); c.near((skew / 0.25) ** 2, 130, 0.5, "130건"); c.has(`0.9630 ≈ ${pc(0.96 ** 30)}`, "구매자 0명");
const cp = c.fn("cltPop");
for (const k of ["unif", "two", "order", "buy"]) { const p = cp(k), r = S.rng(9), x = S.range(40000, () => p.draw(r)); c.near(S.mean(x), p.mu, 5 * p.sd / 200, `${k} 평균`); c.near(S.sd(x) / p.sd, 1, 0.05, `${k} 표준편차`); if (k !== "order") c.near(S.skew(x), p.skew, 0.15, `${k} 왜도`); const m = S.range(6000, () => p.mean(r, 30)); c.near(S.sd(m) / (p.sd / Math.sqrt(30)), 1, 0.04, `${k} 표준오차`); if (p.pdf) c.near(S.sum(S.linspace(p.x[0] - 1, p.x[1] + 60, 20001).map(p.pdf)) * ((p.x[1] - p.x[0] + 61) / 20000), 1, 0.002, `${k} 밀도의 넓이`); }
for (const s of [1, 2, 3, 4, 5, 6]) for (const n of [10, 30]) { const p = cp("order"), r = S.rng(s), z = S.range(2000, () => ((p.mean(r, n) - p.mu) * Math.sqrt(n)) / p.sd); c.ok(z.filter((v) => v > 1.96).length / 2000 > 0.025 && z.filter((v) => v < -1.96).length / 2000 < 0.018, `주문 금액 꼬리 n=${n} 시드 ${s}`); }
// 그림 7-3: 지수분포 n개의 평균은 감마분포(n, 1/n)
{ const f = (n) => Math.exp(n * Math.log(n) - n - S.gammaln(n)); c.near(S.chi2.pdf(60, 60) * 60, f(30), 1e-9, "감마 밀도"); for (const [i, n, lo, hi] of [[0, 1, 0, 4.2], [1, 5, 0, 2.8], [2, 30, 0.3, 1.9]]) c.ok(c.html.includes(`<path d="M${f1(40 + i * 260 + ((1 - lo) / (hi - lo)) * 210)} 225 v6"`), `그림 7-3 n=${n} 눈금`); c.ok(c.html.includes(`M40,${f1(225 - 165 / 1.06)} `), "그림 7-3 n=1 시작점"); }
// 그림 7-2: 같은 시드로 다시 뽑는다
{ const r = S.rng(8), X = (v) => f1(150 + v * 78); S.range(4, (i) => { const x = S.range(20, () => r.lognormal(Math.log(2.2), sg)); c.ok(c.html.includes(`<path d="M${X(S.mean(x))} ${143 + i * 24} V`) && c.html.includes(`<circle cx="${X(x[0])}" cy="${152 + i * 24}"`), `그림 7-2 표본 ${i + 1}`); }); c.near(sd / Math.sqrt(20), 4900, 50, "표준오차 4,900원"); c.ok(c.html.includes(`<path d="M${X(2.8)} 18`), "그림 7-2 모평균"); }
// 유한모집단
for (const [N, d] of [[2000, 3], [10000, 3], [500000, 3], [5e7, 3]]) { const f = Math.sqrt((N - 1000) / (N - 1)); c.has(`${n0(N)} ${N === 2000 ? "50%" : N === 10000 ? "10%" : N === 500000 ? "0.2%" : "0.002%"} ${f.toFixed(d)} ${(Math.sqrt(0.25 / 1000) * f * 100).toFixed(2)}%p`, "FPC 표"); }
{ const r = S.rng(5), v = S.range(200, () => r.n()), e = S.range(6000, () => S.mean(r.sample(v, 100))); c.near(S.sd(e) / ((S.sd(v, 0) / 10) * Math.sqrt(100 / 199)), 1, 0.04, "유한모집단 수정 모의실험"); }
// 설계효과
const deff = (m, r) => 1 + (m - 1) * r; c.near(deff(5, 0.3), 2.2, 1e-12, "2.2"); c.has(`약 ${Math.round(1000 / 2.2)}건의 정보`, "유효 표본"); c.near(Math.sqrt(2.2), 1.48, 0.005, "1.48배"); c.near(deff(100, 0.05), 5.95, 1e-12, "5.95");
c.near(deff(20, 0.3), 6.7, 1e-12, "6.7"); c.near(240 / 6.7, 36, 0.2, "36건"); c.near(12 / 0.3, 40, 1e-9, "상한 40건"); c.near(deff(50, 0.2), 10.8, 1e-12, "퀴즈"); c.near(1000 / 10.8, 93, 0.5, "93"); c.near(Math.sqrt(10.8), 3.3, 0.02, "약 3분의 1");
const df = c.fn("deffSim");
for (const [m, rho] of [[1, 0.3], [5, 0], [5, 0.3], [20, 0.3], [40, 0.9]]) { const o = df(m, rho, 3, 4000); c.near(S.sd(o.means) / (10 * Math.sqrt(deff(m, rho) / 240)), 1, 0.05, `설계효과 m=${m} ρ=${rho}`); c.near(S.mean(o.means), 28, 0.3, "평균"); if (rho <= 0.3) c.near(S.mean(o.naive), 10 / Math.sqrt(240), 0.015, "독립으로 본 표준오차"); }
c.near(8 / Math.sqrt(400), 0.4, 1e-12, "퀴즈 SE"); c.near(8 / Math.sqrt(1600), 0.2, 1e-12, "퀴즈 SE"); c.near(12 / 20, 0.6, 1e-12, "퀴즈 오답"); c.near(8 / 400, 0.02, 1e-12, "퀴즈 오답");
c.done();
