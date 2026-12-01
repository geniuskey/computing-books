/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("causal");
const n0 = (v) => Math.round(v).toLocaleString("en-US"), pc = (v, d = 1) => (v * 100).toFixed(d) + "%";
// 잠재적 결과 표(천 원): [Y(0), Y(1), 쿠폰]
const P = [[40, 42, 1], [36, 40, 1], [32, 38, 1], [20, 26, 0], [16, 24, 0], [12, 22, 0]], m = (f, g) => S.mean(P.filter(f).map(g));
for (const [a, b] of P) { c.ok(c.html.includes(`<td class="num">${b - a}</td>`), "효과 칸"); }
const T = (p) => p[2] === 1, C = (p) => p[2] === 0, ate = m(() => true, (p) => p[1] - p[0]), att = m(T, (p) => p[1] - p[0]), sel = m(T, (p) => p[0]) - m(C, (p) => p[0]), naive = m(T, (p) => p[1]) - m(C, (p) => p[0]);
c.has(`여기서는 ${ate}천 원이다. 실제로`, "ATE"); c.has(`고, ${att}천 원이다. 이 예에서는`, "ATT"); c.has(`${m(T, (p) => p[1])} − ${m(C, (p) => p[0])} = ${naive}천 원`, "단순 차이"); c.has(`${att} + ${sel} = ${naive}`, "분해"); c.has(`평균 ${m(T, (p) => p[0])}천 원`, "받은 고객의 Y(0)");
c.has("평균 40,000원, 받지 않은 고객은 평균 16,000원", "도입"); c.has("24,000원을 더", "도입 차이");
{ const y = (v) => 240 - v * 4.75; c.near(y(40), 50, 0.01, "그림 17-1"); c.near(y(36), 69, 0.01, "그림 17-1"); c.near(y(16), 164, 0.01, "그림 17-1"); }
// 쿠폰 시뮬레이터: 항등식과 편향
const cp = c.fn("couponSim");
for (const mode of ["pick", "rand"]) for (let s = 1; s <= 20; s++) { const o = cp(mode, 1.5, 3, 400, s); c.ok(Math.abs(o.naive - o.att - o.sel) < 1e-9, "단순 차이 = ATT + 선택 편향"); }
const avg = (mode, k, t, n, key) => S.mean(S.range(400, (i) => cp(mode, k, t, n, 50 + i)[key])), sdv = (mode, n) => S.sd(S.range(300, (i) => cp(mode, 1.5, 3, n, 900 + i).naive));
c.near(avg("rand", 1.5, 3, 400, "naive"), 3, 0.15, "무작위 배정의 중심은 ATE"); c.ok(avg("pick", 1.5, 0, 400, "naive") > 5, "효과가 0이어도 차이가 크다");
c.near(avg("pick", 1.5, 3, 50, "naive"), avg("pick", 1.5, 3, 1000, "naive"), 0.25, "표본을 늘려도 치우침은 그대로"); c.ok(sdv("pick", 1000) < sdv("pick", 50) / 3 && sdv("rand", 50) > 2 * sdv("rand", 400), "표본이 커지면 흔들림만 준다"); c.ok(avg("pick", 1.5, 3, 400, "att") < 3, "ATT < ATE");
for (const n of [50, 1000]) for (const k of [0, 3]) for (let s = 1000; s < 1300; s++) c.ok(cp("pick", k, 8, n, s) !== null, "빈 집단이 없다");
// DAG 세 구조: 이론값과 비교
const dag = c.fn("dagData");
for (const [b, a] of [[0.5, 1], [0, 0.6], [1, 1.5]]) {
  const N = 60000, f = dag("fork", b, a, N, 5), h = dag("chain", b, a, N, 6), l = dag("collider", b, a, N, 7);
  c.near(f.raw.b, b + (a * a) / (1 + a * a), 0.03, "교란, 조정 전"); c.near(f.adj.coef[1], b, 0.03, "교란, 조정 후");
  c.near(h.raw.b, b + a * a, 0.03, "매개, 조정 전 = 전체 효과"); c.near(h.adj.coef[1], b, 0.03, "매개, 조정 후 = 직접 효과"); c.near(h.truth, b + a * a, 1e-12, "매개의 참값");
  c.near(l.raw.b, b, 0.03, "충돌, 조정 전"); c.near(l.adj.coef[1], (b - a * a) / (1 + a * a), 0.03, "충돌, 조정 후");
}
c.has(`−${Math.abs((0.5 - 1) / 2)} 근처로`, "충돌 조정값"); for (let s = 1; s <= 15; s++) c.ok(dag("collider", 0.5, 1, 600, s).adj.coef[1] < -0.1, "600명에서도 부호가 뒤집힌다");
// 버크슨
const bk = c.fn("pickBooks"), theory = (q) => { const z = S.norm.inv(1 - q), l = S.norm.pdf(z) / q, v = 1 + z * l - l * l; return (v - 1) / (v + 1); };
c.has(`약 −${Math.abs(theory(0.2)).toFixed(2)}가 된다`, "상위 20% 상관"); for (const q of [0.05, 0.2, 0.5]) c.near(bk(q, 0, 60000, 3).sel, theory(q), 0.03, "선택 후 상관 이론값");
for (let s = 1; s <= 10; s++) { const o = bk(0.2, 0.5, 2000, s); c.ok(o.all > 0.4 && o.sel < -0.1 && o.k === 400 && o.on.filter(Boolean).length === 400, "상관 0.5에서도 뽑힌 책은 음의 상관"); const f = bk(1, 0, 2000, s); c.near(f.sel, f.all, 1e-12, "100%면 같다"); }
// ITT
c.has(`${pc(0.07)} − ${pc(0.044)} = ${((0.07 - 0.044) * 100).toFixed(1)}%p`, "켠 사람만 비교"); c.near(420 / 6000, 0.07, 1e-12, "켠 사람"); c.near(80 / 4000, 0.02, 1e-12, "켜지 않은 사람"); c.near(500 / 10000 - 440 / 10000, 0.006, 1e-12, "ITT"); c.ok(420 + 80 === 500, "합계");
c.has(`${pc(0.05)} − ${pc(0.044)} = 0.6%p`, "ITT 표기"); c.near(0.006 / 0.6, 0.01, 1e-12, "순응자 효과"); c.has("0.6 ÷ 0.6 = 1.0%p", "순응자 표기"); c.near(2.6 - 1.0, 1.6, 1e-9, "선택 편향 1.6%p"); c.has("차이인 1.6%p", "표기");
// 켠 사람의 반사실(6%)을 직접 구해도 같다: 대조군 440명 중 켜지 않을 4,000명의 구매 80명을 빼면 360/6,000
c.near(420 / 6000 - (440 - 80) / 6000, 0.01, 1e-12, "순응자 효과 검산");
// 층화·표준화
const st = [[480, 1600, 100, 400], [160, 1600, 384, 6400]], d = st.map(([a, b, x, y]) => a / b - x / y);
st.forEach(([a, b, x, y]) => { c.has(`${n0(a)}/${n0(b)} = ${pc(a / b)}`, "층화 표"); c.has(`${n0(x)}/${n0(y)} = ${pc(x / y)}`, "층화 표"); });
c.has(`640/3,200 = ${pc(640 / 3200)}`, "합계"); c.has(`484/6,800 = ${pc(484 / 6800)}`, "합계"); c.has(`${((640 / 3200 - 484 / 6800) * 100).toFixed(1)}%p`, "합친 차이");
c.has(`0.8 × 4.0 = ${((0.2 * d[0] + 0.8 * d[1]) * 100).toFixed(1)}%p`, "ATE"); c.has(`0.5 × 4.0 = ${((0.5 * d[0] + 0.5 * d[1]) * 100).toFixed(1)}%p`, "ATT");
// 그림 17-4
const share = (k) => { const t = Array(10).fill(0), N = 300000; for (let i = 0; i < N; i++) { const L = -8 + (16 * (i + 0.5)) / N, e = S.sigmoid(k * L); t[Math.min(9, Math.floor(e * 10))] += (2 * e * S.norm.pdf(L) * 16) / N; } return t; };
const bars = [...c.html.matchAll(/<rect x="(\d+)" y="([\d.]+)" width="26" height="([\d.]+)"\/>/g)].map((q) => q.slice(1).map(Number));
c.ok(bars.length === 40, "그림 17-4 막대 수");
for (const [k, x0] of [[0.8, 50], [4, 450]]) share(k).forEach((v, i) => { for (const [up, j] of [[true, i], [false, 9 - i]]) { const b = bars.find(([x, y]) => x === x0 + j * 30 + 2 && (up ? y < 140 : y === 140)); c.near(b[2], v * 170, 0.06, "그림 17-4 막대 높이"); if (up) c.near(b[1] + b[2], 140, 0.11, "그림 17-4 막대 바닥"); } });
c.near(share(4)[9], 0.57, 0.005, "57%"); c.near(share(4)[0], 0.015, 5e-4, "1.5%");
// 이중차분
c.ok(61 - 52 === 9 && 53 - 48 === 5 && 61 - 53 === 8 && 61 - 52 - (53 - 48) === 4, "이중차분 표");
{ const y = (v) => 240 - (v - 45) * 10; for (const [v, py] of [[52, 170], [61, 80], [48, 210], [53, 160], [57, 120]]) { c.near(y(v), py, 1e-9, "그림 17-5"); c.ok(c.html.includes(`cy="${py}"`), "그림 17-5 점"); } }
const dd = c.fn("didSim"), many = (mode, key) => S.mean(S.range(400, (i) => dd(mode, 4, 0.8, i + 1)[key]));
c.near(many("ok", "did"), 4, 0.08, "평행이면 치우침이 없다"); c.near(many("post", "did") - 4, 3.5 * 0.8, 0.08, "시행과 동시에"); c.near(many("post", "slope"), 0, 0.04, "사전 추세는 같다"); c.near(many("pre", "did") - 4, 6 * 0.8, 0.08, "처음부터 벌어짐"); c.near(many("pre", "slope"), 0.8, 0.04, "사전 추세로 보인다");
c.has("약 2.8(= 3.5 × 0.8)", "시행과 동시에 표기"); for (let s = 1; s <= 12; s++) c.ok(Math.abs(dd("ok", 4, 0.8, s).did - 4) < 1.4 && Math.abs(dd("post", 4, 0.8, s).slope) < 0.55 && dd("pre", 4, 0.8, s).slope > 0.25, "여러 시드");
c.ok(150 - 120 - (115 - 100) === 15, "퀴즈"); c.near(21.03 - 20.44 - (21.17 - 23.33), 2.75, 1e-9, "카드·크루거"); c.has("0.59 − (−2.16) = 2.75", "표기");
// 회귀 불연속
const rd = c.fn("rddData", ["rddMean"]), fit = c.fn("rddFit");
const rep = (h, kind, man, n = 1000) => { const r = S.rng(99), o = []; for (let i = 0; i < 200; i++) { const q = rd(n, man, r), f = fit(q.xs, q.ys, h, kind); o.push(f); } return { bias: S.mean(o.map((f) => f.est)) - 1, sd: S.sd(o.map((f) => f.est)), se: S.mean(o.map((f) => f.se)) }; };
const a = rep(0.5, "line"), b15 = rep(1.5, "line"), b3 = rep(3, "line"), b4 = rep(4, "line"), b5 = rep(5, "line");
c.ok(a.sd > b15.sd && b15.sd > b3.sd && b3.sd > b5.sd, "넓을수록 덜 흔들린다"); c.ok(Math.abs(b15.bias) < 0.06 && Math.abs(b3.bias) < 0.1 && b4.bias > 2 * Math.abs(b3.bias) && b5.bias > b4.bias, "3을 넘으면 치우침이 커진다"); c.near(b15.se, b15.sd, 0.03, "표준오차와 실제 흔들림");
c.ok(rep(0.5, "mean").bias > 0.25 && rep(1.5, "mean").bias > 0.8, "평균 비교는 좁아도 치우친다"); c.ok(Math.abs(rep(0.5, "line", true).bias) > 0.4, "조작하면 좁은 창도 치우친다");
{ const q = rd(60000, true, S.rng(1)), lo = q.xs.filter((x) => x >= 4.5 && x < 5).length, hi = q.xs.filter((x) => x >= 5 && x < 5.5).length; c.ok(hi > 1.5 * lo, "기준선 위에 몰린다"); }
for (let i = 1; i < 200; i++) c.ok(fit(...Object.values(rd(300, true, S.rng(i))), 0.4, "line") !== undefined, "극단값에서 멈추지 않는다");
{ const q = rd(800, false, S.rng(8)), f = fit(q.xs, q.ys, 2, "line"), idx = q.xs.map((x, i) => i).filter((i) => q.xs[i] >= 5 && q.xs[i] <= 7), o = S.line(idx.map((i) => q.xs[i] - 5), idx.map((i) => q.ys[i])); c.near(f.R.a, o.a, 1e-8, "절편"); c.near(Math.sqrt(f.R.v), o.se[0], 1e-8, "절편의 표준오차"); }
// E-값
c.has(`≈ ${(1.5 + Math.sqrt(1.5 * 0.5)).toFixed(2)}`.replace("≈", "\\approx"), "E-값"); c.has("위험비 2.37 이상", "E-값 표기");
c.done();
