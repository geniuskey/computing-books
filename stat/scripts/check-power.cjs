/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("power");
const n0 = (v) => Math.round(v).toLocaleString("en-US"), z975 = S.norm.inv(0.975), p2 = (z) => 2 * S.norm.sf(Math.abs(z));
const figs = c.html.split('<figure class="diagram">').slice(1).map((f) => f.split("</figure>")[0]);
// 글꼴 실험: 표준편차 120초, 100만 명씩
const seF = 120 * Math.sqrt(2 / 1e6); c.near(seF, 0.17, 5e-3, "표준오차"); c.near(0.4 / seF, 2.36, 5e-3, "z"); c.near(p2(0.4 / seF), 0.018, 5e-4, "p"); c.near(0.4 / 120, 0.003, 5e-4, "d");
// 여러 효과 크기
const or = (a, b) => b / (1 - b) / (a / (1 - a));
c.has(or(0.02, 0.01).toFixed(3), "신약 오즈비"); c.has(or(0.04, 0.044).toFixed(3), "전환율 오즈비"); c.near(1 / 0.01, 100, 1e-9, "NNT"); c.near(1 / (0.044 - 0.04), 250, 1e-9, "NNT 전환율"); c.near(0.6 / 0.4, 1.5, 1e-12, "위험비"); c.near(or(0.4, 0.6), 2.25, 1e-12, "오즈비"); c.near(1 / 0.0002, 5000, 1e-6, "퀴즈 NNT"); c.near(10 / 20, 0.5, 1e-12, "d 0.5"); c.near(10 / 10, 1, 1e-12, "d 1.0");
c.ok((figs[0].match(/r="6" fill="var\(--c3\)"/g) || []).length === 3 && (figs[0].match(/<circle[^>]*r="6"/g) || []).length === 200, "그림 10-1: 200명 중 3명");
// 겹침: 수치 적분과 표본으로 확인
const ov = c.fn("overlapStats");
for (const d of [0.2, 0.5, 0.8, 2]) { const e = ov(d); let a = 0; for (let x = -9; x < 12; x += 0.001) a += 0.001 * Math.min(S.norm.pdf(x), S.norm.pdf(x, d)); c.near(e.overlap, a, 1e-4, "겹치는 넓이"); const r = S.rng(9); let k = 0, u = 0; for (let i = 0; i < 40000; i++) { const b = r.n(d); if (b > r.n()) k++; if (b > 0) u++; } c.near(e.sup, k / 40000, 0.011, "P(B > A)"); c.near(e.above, u / 40000, 0.011, "A의 평균을 넘는 비율"); }
c.near(ov(0.5).sup, 0.64, 5e-3, "64%"); c.near(ov(0.8).overlap, 0.69, 5e-3, "69%"); c.near(ov(0.8).sup, 0.71, 5e-3, "71%");
// 표본 크기
const k80 = z975 + S.norm.inv(0.8); c.near(k80, 2.8, 5e-3, "2.80"); c.near(S.norm.inv(0.8), 0.84, 5e-3, "0.84"); c.near(k80 ** 2, 7.85, 5e-3, "7.85"); c.near(2 * k80 ** 2, 16, 0.35, "16/d²"); c.near(z975 + S.norm.inv(0.9), 3.24, 5e-3, "3.24"); c.near(S.norm.inv(0.9), 1.28, 5e-3, "1.28");
const nA = S.nProps(0.04, 0.044), nB = S.nProps(0.04, 0.042);
c.has(`집단마다 ${n0(nA)}명`, "4% → 4.4%"); c.has(`집단마다 ${n0(S.nProps(0.04, 0.044, 0.05, 0.9))}명`, "검정력 90%"); c.has(`${n0(nB)}명으로 ${(nB / nA).toFixed(1)}배`, "4% → 4.2%");
c.ok(Math.ceil((2 * nA) / 10000) === 8 && Math.ceil((2 * nB) / 10000) === 31, "8일과 31일"); c.near(S.powerProps(0.04, 0.044, 5000), 0.17, 5e-3, "5,000명 검정력 17%"); c.near(S.powerProps(0.04, 0.042, nA), 0.3, 0.015, "절반 효과 약 30%"); c.ok(S.nProps(0.2, 0.22) < S.nProps(0.04, 0.044) / 4, "기준 비율이 높으면 크게 줄어든다");
{ const h = 2 * Math.asin(Math.sqrt(0.044)) - 2 * Math.asin(Math.sqrt(0.04)); c.has(`${n0(Math.ceil((2 * k80 ** 2) / h ** 2))}명`, "아크사인 근사"); c.has("# 39455", "코드 주석"); }
// 비중심 t 분포의 검정력(카이제곱 밀도로 적분): d = 0.5에서 t 검정은 64명
const powT = (d, n) => { const df = 2 * n - 2, nc = d * Math.sqrt(n / 2), tc = S.t.inv(0.975, df), lo = S.chi2.inv(1e-9, df), hi = S.chi2.inv(1 - 1e-9, df), dx = (hi - lo) / 1500; let s = 0; for (let i = 0; i < 1500; i++) { const x = lo + (i + 0.5) * dx, q = Math.sqrt(x / df); s += S.chi2.pdf(x, df) * dx * (S.norm.sf(tc * q - nc) + S.norm.cdf(-tc * q - nc)); } return s; };
c.ok(S.nMeans(0.5) === 63 && powT(0.5, 63) < 0.8 && powT(0.5, 64) >= 0.8, "63명과 64명"); c.near(S.nMeans(0.4), 100, 2, "퀴즈 100명"); c.near(S.nMeans(0.2), 400, 10, "퀴즈 400명");
// 그림 10-2: X = 60 + (z + 3) × 680/9.5, Y = 220 − 430 × 밀도
const X = (v) => 60 + ((v + 3) * 680) / 9.5;
for (const [v, px] of [[-1.96, 134.4], [0, 274.7], [1.96, 415], [2.8, 475.3]]) c.near(X(v), px, 0.15, "그림 10-2 눈금");
const path = (f, color) => figs[f].match(new RegExp(`<path d="M([\\d., L]+)" stroke="var\\(--${color}\\)"`))[1].split(" L").map((v) => v.split(",").map(Number));
for (const [col, mu] of [["c1", 0], ["c2", k80]]) path(1, col).filter((_, i) => i % 9 === 0).forEach(([x, y]) => c.near(220 - 430 * S.norm.pdf(((x - 60) * 9.5) / 680 - 3, mu), y, 0.25, "그림 10-2 곡선"));
// 승자의 저주: 이론값을 시뮬레이션과 수치 적분으로 확인
const sm = c.fn("typeSM"), curse = c.fn("curseSim");
for (const d of [0.25, 1, 2, 2.8]) { let pw = 0, neg = 0, size = 0; for (let x = -12; x < 14; x += 0.0005) if (Math.abs(x) >= z975) { const w = 0.0005 * S.norm.pdf(x, d); pw += w; size += w * Math.abs(x); if (x < 0) neg += w; } const t = sm(d); c.near(t.power, pw, 5e-4, "검정력"); c.near(t.S, neg / pw, 3e-3, "S"); c.near(t.M, size / pw / d, 0.02, "M"); c.near(t.power, S.powerZ(d), 1e-12, "powerZ"); }
const se5 = Math.sqrt((0.04 * 0.96 + 0.044 * 0.956) / 5000), t5 = sm(0.004 / se5);
c.near(se5 * 100, 0.4, 5e-3, "표준오차 0.40%p"); c.near(z975 * se5 * 100, 0.79, 5e-3, "0.79%p"); c.near(t5.M, 2.5, 0.05, "2.5배"); c.near(t5.M * 0.4, 1, 0.02, "1.0%p"); c.near(t5.S, 0.01, 2e-3, "약 1%");
for (const seed of [2, 3, 4, 5]) {
  const avg = (o) => S.mean(o.filter((v) => v.sig).map((v) => Math.abs(v.d))) * 100, a = curse(0.04, 0.044, 5000, seed, 3000);
  c.near(a.filter((v) => v.sig).length / 3000, 0.17, 0.025, "유의한 비율"); c.near(S.mean(a.map((v) => v.d)) * 100, 0.4, 0.03, "전체 평균"); c.near(avg(a), 1, 0.06, "유의한 평균"); c.ok(a.filter((v) => v.sig).every((v) => Math.abs(v.d) > 0.0065), "유의한 결과는 진짜 효과에서 멀다");
}
c.near(avgOf(curse(0.04, 0.044, 40000, 7, 800)) / 0.4, 1.1, 0.05, "4만 명이면 1.1배");
function avgOf(o) { return S.mean(o.filter((v) => v.sig).map((v) => Math.abs(v.d))) * 100; }
{ const t = sm(0.001 / Math.sqrt((0.04 * 0.96 + 0.041 * 0.959) / 5000)); c.ok(t.M > 9 && t.S > 0.2, "효과 0.1%p"); const b = [2, 3, 4].flatMap((s) => curse(0.04, 0.041, 5000, s, 3000)).filter((v) => v.sig); c.near(b.filter((v) => v.d < 0).length / b.length, t.S, 0.06, "부호가 반대인 비율"); }
// 그림 10-3: x = 80 + 660 × 검정력, y = 250 − 55 × (M − 1)
const inv = (pw) => { let a = 0.05, b = 6; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; sm(m).power < pw ? (a = m) : (b = m); } return a; };
for (const [pw, px, py, m] of [[0.17, 192.2, 168, 2.5], [0.5, 410, 227.6, 1.4], [0.8, 608, 243.1, 1.1]]) { const t = sm(inv(pw)); c.near(80 + 660 * pw, px, 0.1, "그림 10-3 x"); c.near(250 - 55 * (t.M - 1), py, 0.1, "그림 10-3 y"); c.near(t.M, m, 0.05, "과장 비율"); }
path(2, "c3").filter((_, i) => i % 8 === 0).forEach(([x, y]) => c.near(250 - 55 * (sm(inv((x - 80) / 660)).M - 1), y, 0.8, "그림 10-3 곡선"));
// 관측 검정력과 그림 10-4
const obs = (p) => S.powerZ(S.norm.inv(1 - p / 2));
for (const [p, v, px, py] of [[0.01, 73, 86.6, 89.2], [0.05, 50, 113, 140], [0.2, 25, 212, 195.1], [0.5, 10, 410, 227.2]]) { c.has(`p = ${p.toFixed(2)} → ${v}%`, "관측 검정력"); c.near(obs(p) * 100, v, 0.5, "관측 검정력 값"); c.near(80 + 660 * p, px, 0.1, "그림 10-4 x"); c.near(250 - 220 * obs(p), py, 0.1, "그림 10-4 y"); }
path(3, "c1").slice(2).forEach(([x, y]) => c.near(250 - 220 * obs((x - 80) / 660), y, 2.1, "그림 10-4 곡선"));
// 정밀도
c.near(Math.ceil(2 * ((z975 * 120) / 10) ** 2), 1107, 0, "1,107명"); c.has("1{,}107", "정밀도 공식");
// 동등성
c.near((6 + 20) / 8, 3.25, 1e-12, "z 아래"); c.near((6 - 20) / 8, -1.75, 1e-12, "z 위"); c.near(S.norm.sf(3.25), 0.0006, 5e-5, "p 아래"); c.near(S.norm.cdf(-1.75), 0.04, 5e-4, "p 위"); c.near(p2(6 / 8), 0.453, 5e-4, "차이의 p");
const z95 = S.norm.inv(0.95); c.has(`−${(z95 * 8 - 6).toFixed(1)}~${(6 + z95 * 8).toFixed(1)} ms`, "90% 구간"); c.has(`−${(z975 * 8 - 6).toFixed(1)}~${(6 + z975 * 8).toFixed(1)} ms`, "95% 구간");
[[6, 8, 66], [10, 4, 116], [35, 8, 166], [9.6, 17, 216]].forEach(([m, se, y]) => { for (const [z, w] of [[z975, "1.5"], [z95, "6"]]) { const q = [...figs[4].matchAll(/<path d="M([\d.]+) (\d+) H([\d.]+)" stroke-width="([\d.]+)"/g)].find((v) => +v[2] === y && v[4] === w); c.near(460 + 5 * (m - z * se), +q[1], 0.12, "그림 10-5 왼쪽"); c.near(460 + 5 * (m + z * se), +q[3], 0.12, "그림 10-5 오른쪽"); } });
const nEq = (m) => Math.ceil((2 * (z95 + S.norm.inv(0.9)) ** 2 * 2500) / m ** 2); c.has(`집단마다 ${nEq(20)}번`, "동등성 표본"); c.has(`${nEq(10)}번이 필요`, "절반 한계");
const eq = c.fn("equivSim"), sh = (o, ...t) => o.filter((v) => t.includes(v.type)).length / o.length;
for (const seed of [1, 2, 3]) {
  c.ok(sh(eq(0, 10, 20, 50, seed, 2000), 3) > 0.9, "작은 표본은 보류"); c.near(sh(eq(0, 108, 20, 50, seed, 2000), 0, 1), 0.8, 0.035, "108번이면 80%"); c.near(sh(eq(20, 108, 20, 50, seed, 2000), 0, 1), 0.05, 0.018, "경계에서 5%");
  const o = eq(10, 600, 20, 50, seed, 2000); c.ok(sh(o, 1) > 0.5 && sh(o, 1) > Math.max(sh(o, 0), sh(o, 2), sh(o, 3)), "동등 + 유의가 가장 많다");
}
c.ok(eq(5, 80, 20, 50, 4, 500).every((o) => { const se = 50 * Math.sqrt(2 / 80), tost = Math.max(S.norm.sf((o.est + 20) / se), S.norm.cdf((o.est - 20) / se)) < 0.05; return tost === (o.type === 0 || o.type === 1); }), "TOST와 90% 구간이 일치");
// 큰 표본의 작은 차이
const grow = c.fn("growPath"); let hit = 0, inside = 0, miss = 0; for (let s = 1; s <= 60; s++) { const g = grow(0.4, [1000, 100000, 5e6], 120, s)[2]; hit += +(g.p < 0.05); inside += +(g.lo > -5 && g.hi < 5); miss += +(grow(7, [1000], 120, s)[0].p > 0.05); }
c.ok(hit >= 58 && inside === 60, "500만 명이면 유의하지만 범위 안"); c.ok(miss > 35, "7초라도 1,000명에서는 대개 유의하지 않다");
{ const x = S.range(1500, (s) => grow(2, [1000, 5000], 120, s)[1].est); c.near(S.mean(x), 2, 0.2, "추정값 평균"); c.near(S.sd(x), 120 * Math.sqrt(2 / 5000), 0.15, "추정값 표준오차"); }
c.done();
