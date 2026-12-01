/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("testing");
// 모든 배정을 직접 센다(비트마스크)
const bits = (m) => { let k = 0; for (; m; m &= m - 1) k++; return k; };
const enumerate = (a, b) => { const all = a.concat(b), n = a.length, tot = S.sum(all), out = []; for (let m = 0; m < 1 << all.length; m++) if (bits(m) === n) { let s = 0; all.forEach((v, i) => { if ((m >> i) & 1) s += v; }); out.push(s / n - (tot - s) / b.length); } return out; };
// 홍차 실험: 70가지를 모두 세어 맞힌 잔 수를 확인
const tea = c.fn("teaProb"), hits = enumerate([1, 1, 1, 1], [0, 0, 0, 0]).map((d) => 2 * d + 2);
const cnt = [0, 1, 2, 3, 4].map((j) => hits.filter((h) => Math.abs(h - j) < 1e-9).length);
c.ok(cnt.join() === "1,16,36,16,1", "홍차 70가지"); cnt.forEach((v, j) => c.near(tea(4, j), v / 70, 1e-12, "teaProb")); cnt.forEach((v) => c.has(`${v}/70`, "홍차 확률"));
c.has(`약 ${((100 * 17) / 70).toFixed(1)}%다`, "세 잔 이상"); c.near(1 / 70, 0.014, 5e-4, "1.4%"); c.near(tea(3, 3), 1 / 20, 1e-12, "여섯 잔"); c.near(tea(6, 6), 1 / 924, 1e-12, "열두 잔");
for (const k of [3, 5, 6]) c.near(S.sum(S.range(k + 1, (j) => tea(k, j))), 1, 1e-12, "확률의 합");
// 포장 시간: 70가지
const A = [52, 58, 61, 65], B = [45, 48, 50, 56], ds = enumerate(A, B), obs = S.mean(A) - S.mean(B);
c.has(A.join(" · "), "A"); c.has(B.join(" · "), "B"); c.has(`${S.mean(A).toFixed(2)}초`, "A 평균"); c.has(`${S.mean(B).toFixed(2)}초`, "B 평균"); c.near(obs, 9.25, 1e-12, "차이");
const one = ds.filter((d) => d >= obs - 1e-9).length, two = ds.filter((d) => Math.abs(d) >= obs - 1e-9).length;
c.ok(ds.length === 70 && one === 2 && two === 4, "70가지 중 4가지"); c.has(`4/70 ≈ ${(4 / 70).toFixed(3)}`, "순열 p");
// 24명 자료: 합계별 누적 계산을 무작위로 섞은 결과와 비교
const exact = c.fn("exactPerm"), e8 = exact(A, B); c.ok(e8.one === 2 && e8.two === 4 && e8.total === 70, "exactPerm 8명");
const A2 = [59, 65, 49, 64, 55, 57, 51, 49, 74, 50, 53, 55], B2 = [34, 54, 47, 56, 57, 43, 57, 35, 63, 42, 59, 41], e24 = exact(A2, B2);
c.ok(c.html.includes(`[${A2.join(", ")}], [${B2.join(", ")}]`), "24명 자료"); c.ok(e24.total === 2704156, "2,704,156가지"); c.has("2,704,156가지", "표기");
c.near(S.permTest(A2, B2, { B: 40000, seed: 3 }).p, e24.two / e24.total, 0.005, "24명 p"); c.ok(e24.two / e24.total < 4 / 70, "24명의 p값이 더 작다"); c.has(`양쪽 p값은 ${(e24.two / e24.total).toFixed(3)}`, "24명 정확한 p"); c.has(`차이가 ${(S.mean(A2) - S.mean(B2)).toFixed(2)}초`, "24명 차이");
const q1 = exact([3, 9, 4], [1, 7, 2, 8]), w1 = enumerate([3, 9, 4], [1, 7, 2, 8]), o1 = 16 / 3 - 18 / 4; c.ok(q1.total === 35 && q1.two === w1.filter((d) => Math.abs(d) >= Math.abs(o1) - 1e-9).length, "인원이 다른 경우");
// 그림 9-1, 9-2의 점
const figs = c.html.split('<figure class="diagram">').slice(1).map((f) => f.split("</figure>")[0]);
c.ok((figs[0].match(/<circle/g) || []).length === 70 && (figs[0].match(/<circle cx="680"/g) || []).length === 1, "그림 9-1 점 70개");
const dots = [...figs[1].matchAll(/<circle cx="(\d+)" cy="\d+" r="5.5"( fill="var\(--c3\)")?\/>/g)], want = ds.map((d) => Math.round(400 + d * 28)).sort((a, b) => a - b);
c.ok(dots.map((m) => +m[1]).sort((a, b) => a - b).join() === want.join(), "그림 9-2 위치"); c.ok(dots.filter((m) => m[2]).length === 4, "그림 9-2 강조 네 개"); c.near(400 + 9.25 * 28, 659, 1e-9, "관측선"); c.near(400 - 9.25 * 28, 141, 1e-9, "반대쪽 선");
// 전환율 z 검정
const t = S.propTest(200, 5000, 245, 5000), pool = 445 / 10000;
c.near(t.z, 2.18, 5e-3, "z"); c.near(t.p, 0.029, 5e-4, "p"); c.near(t.p / 2, 0.015, 5e-4, "단측 p"); c.near(Math.sqrt((pool * (1 - pool) * 2) / 5000), 0.00412, 5e-6, "합친 표준오차"); c.near(t.se, 0.00412, 5e-6, "구간의 표준오차");
c.has(`95% 신뢰구간 ${(t.lo * 100).toFixed(2)}~${(t.hi * 100).toFixed(2)}%p`, "신뢰구간"); c.has(`${(t.lo * 100).toFixed(2)}%p에서 ${(t.hi * 100).toFixed(2)}%p까지`, "신뢰구간 본문");
c.ok(2 * S.norm.sf(1.8) > 0.05 && S.norm.sf(1.8) < 0.05 && S.norm.sf(-3) > 0.99, "z = 1.80과 −3의 예");
// 그림 9-5: p값 곡선
const pts = figs[4].match(/<path d="M([\d., L]+)" stroke="var\(--c1\)"/)[1].split(" L").map((v) => v.split(",").map(Number));
pts.filter((_, i) => i % 6 === 0).forEach(([x, y]) => { const th = (x - 80) / 220 - 0.6; c.near(250 - 220 * 2 * S.norm.sf(Math.abs(0.9 - th) / (t.se * 100)), y, 0.15, "그림 9-5 곡선"); });
c.near(80 + (t.lo * 100 + 0.6) * 220, 232.2, 0.1, "하한"); c.near(80 + (t.hi * 100 + 0.6) * 220, 587.8, 0.1, "상한"); c.near(250 - 220 * 2 * S.norm.sf(t.diff / t.se), 243.6, 0.1, "0에서의 p"); c.near(2 * S.norm.sf(t.diff / t.se), 0.029, 5e-4, "구간 표준오차로 구한 p");
// 겔만–스턴의 예와 그림 9-4(x = 320 + 8v)
const p2 = (z) => 2 * S.norm.sf(Math.abs(z)), sd = Math.hypot(10, 10);
c.has(`p = ${p2(2.5).toFixed(3)}`, "연구 1"); c.has(`p = ${p2(1).toFixed(3)}`, "연구 2"); c.has(`p = ${p2(15 / sd).toFixed(3)}`, "차이"); c.near(15 / sd, 1.06, 5e-3, "차이 z"); c.near(sd, 14.1, 0.05, "차이의 표준오차");
for (const [m, s, a, b] of [[25, 10, 363.2, 676.8], [10, 10, 243.2, 556.8], [15, sd, 218.3, 661.7]]) { c.near(320 + 8 * (m - 1.96 * s), a, 0.1, "그림 9-4 왼쪽"); c.near(320 + 8 * (m + 1.96 * s), b, 0.1, "그림 9-4 오른쪽"); c.ok(figs[3].includes(`M${a} `) && figs[3].includes(`H${b}"`), "그림 9-4 선"); }
c.near(S.norm.inv(1 - 0.049 / 2), 1.97, 5e-3, "p = 0.049의 z"); c.near(S.norm.inv(1 - 0.051 / 2), 1.95, 5e-3, "p = 0.051의 z"); c.near(S.powerZ(S.norm.inv(0.975)), 0.5, 1e-3, "재현 확률 50%");
// 이산형: 동전 20번
const pb = (k) => S.sum(S.range(21, (j) => S.binom.pmf(j, 20, 0.5)).filter((v) => v <= S.binom.pmf(k, 20, 0.5) * (1 + 1e-9)));
c.near(pb(5), 0.041, 5e-4, "5번"); c.near(pb(6), 0.115, 5e-4, "6번"); c.near(S.sum(S.range(21).filter((k) => pb(k) <= 0.05).map((k) => S.binom.pmf(k, 20, 0.5))), 0.041, 5e-4, "실제 1종 오류율 4.1%");
// 시뮬레이터: 여러 시드에서 해볼 것의 현상
const pSim = c.fn("pSim"), rate = (a, x = 0.05) => a.filter((v) => v <= x).length / a.length;
for (const seed of [1, 2, 3, 4]) {
  c.near(rate(pSim("two", 0, 20, seed, 2000)), 0.05, 0.017, "효과 0: 5%"); c.near(rate(pSim("peek", 0, 20, seed, 2000)), 0.1, 0.023, "고른 단측: 10%"); c.near(rate(pSim("two", 0.5, 30, seed, 2000)), 0.48, 0.05, "효과 0.5: 절반쯤");
  const e = pSim("two", 0.5, 30, seed, 8); c.ok(Math.max(...e) / Math.min(...e) > 5, "처음 여덟 개의 p값이 제각각");
  const u = pSim("two", 0, 20, seed, 2000); for (let k = 0; k < 10; k++) c.near(u.filter((v) => v > k / 10 && v <= (k + 1) / 10).length / 2000, 0.1, 0.03, "균등분포");
}
const coin = pSim("coin", 0, 20, 5, 2000); c.ok(new Set(coin.map((v) => v.toFixed(6))).size <= 11, "이산형 p값은 11가지 이하"); c.near(rate(pSim("coin", 0, 20, 8, 20000)), 0.041, 0.005, "이산형 1종 오류");
// 오류의 비용: 최저점 공식을 격자 탐색으로 확인
const cost = c.fn("errorCost");
for (const [d, r, q] of [[2, 1, 0.5], [2, 10, 0.5], [2.5, 1, 0.1], [3, 0.5, 0.6]]) { const best = d / 2 + Math.log((r * (1 - q)) / q) / d, g = S.linspace(-3, 8, 11001), arg = g.reduce((a, b) => (cost(a, d, r, q).cost <= cost(b, d, r, q).cost ? a : b)); c.near(best, arg, 2e-3, "비용이 최소인 기준선"); }
{ const b = (r, q) => 1 + Math.log((r * (1 - q)) / q) / 2; c.ok(b(10, 0.5) > b(1, 0.5) && b(1, 0.1) > b(1, 0.5), "기준선이 오른쪽으로 움직인다"); }
c.near(2 * 0.04, 0.08, 1e-12, "퀴즈 양측 p");
{ const se = 5 / S.t.inv(0.975, 38); c.near(S.t.p2(2 / se, 38), 0.42, 0.006, "퀴즈: 구간과 p값이 맞는다"); }
c.done();
