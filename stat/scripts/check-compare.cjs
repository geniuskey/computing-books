/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("compare");
const figs = c.html.split('<figure class="diagram">').slice(1).map((f) => f.split("</figure>")[0]);
// 스튜던트의 수면 자료(R의 sleep, check-stats.cjs와 같은 값)
const s1 = [0.7, -1.6, -0.2, -1.2, -0.1, 3.4, 3.7, 0.8, 0.0, 2.0], s2 = [1.9, 0.8, 1.1, 0.1, -0.1, 4.4, 5.5, 1.6, 4.6, 3.4], df = s2.map((v, i) => v - s1[i]);
const row = (a) => a.map((v) => v.toFixed(1).replace("-", "−")).join(" ").replace("−0.0", "0.0");
c.has(`약 1 ${row(s1)} ${S.mean(s1).toFixed(2)}`, "약 1"); c.has(`약 2 ${row(s2)} ${S.mean(s2).toFixed(2)}`, "약 2"); c.has(`차이 ${row(df)} ${S.mean(df).toFixed(2)}`, "차이");
const w = S.welch(s1, s2), p = S.pairedT(s1, s2);
c.has(`t = ${w.t.toFixed(2)}, p = ${w.p.toFixed(3)}`, "웰치"); c.has(`t = ${p.t.toFixed(2)}, p = ${p.p.toFixed(3)}`, "대응"); c.has(`상관계수는 ${S.corr(s1, s2).toFixed(2)}`, "상관"); c.near(S.sd(df), 1.23, 5e-3, "차이의 표준편차"); c.has(`표준오차는 ${w.se.toFixed(2)}시간에서 ${p.se.toFixed(2)}시간`, "표준오차"); c.near(p.p, 0.0028, 5e-5, "코드 주석 p"); c.near(p.t, 4.062, 5e-4, "코드 주석 t");
c.has(`${p.lo.toFixed(2)}~${p.hi.toFixed(2)}`, "대응 구간"); c.has(`−${(-w.lo).toFixed(2)}~${w.hi.toFixed(2)}`, "웰치 구간"); c.near((p.hi - p.lo) / (w.hi - w.lo), 0.5, 0.02, "폭이 절반");
c.near(S.variance(df), S.variance(s1) + S.variance(s2) - 2 * S.corr(s1, s2) * S.sd(s1) * S.sd(s2), 1e-12, "차이의 분산 공식");
// 그림 11-2: 왼쪽 y = 220 − 25v, 오른쪽 x = 440 + 60v
s1.forEach((v, i) => c.ok(figs[1].includes(`M130 ${(220 - 25 * v).toFixed(1)} L290 ${(220 - 25 * s2[i]).toFixed(1)}`), "그림 11-2 선"));
df.forEach((v) => c.ok(figs[1].includes(`<circle cx="${(440 + 60 * +v.toFixed(1)).toFixed(1)}"`), "그림 11-2 점"));
for (const [v, px] of [[p.lo, 482], [p.hi, 587.6], [w.lo, 427.7], [w.hi, 641.9], [1.58, 534.8]]) c.near(440 + 60 * v, px, 0.1, "그림 11-2 구간");
// 짝지은 비교 시뮬레이터
const ps = c.fn("pairedSim"), rate = (o, k) => o.filter((v) => v.p[k] <= 0.05).length / o.length;
for (const seed of [1, 2, 3]) {
  const a = ps(5, 4, 20, seed, 1000), b = ps(15, 4, 20, seed + 50, 1000); c.near(rate(a, 0), rate(b, 0), 0.06, "개인차가 커져도 짝지은 검정력은 그대로"); c.ok(rate(b, 1) < rate(a, 1) - 0.25, "독립으로 본 쪽은 크게 떨어진다");
  const z = ps(0, 4, 20, seed, 1000); c.near(rate(z, 0), rate(z, 1), 0.05, "개인차가 0이면 비슷하다"); const n = ps(10, 0, 20, seed, 1000); c.near(rate(n, 0), 0.05, 0.022, "효과 0: 5%"); c.ok(rate(n, 1) < 0.01, "효과 0: 독립으로 보면 거의 유의하지 않다");
}
// 웰치와 스튜던트: 요약값으로 한 계산을 실제 표본과 비교
const ws = c.fn("welchSim");
for (const seed of [1, 2, 3]) { const a = ws(10, 40, 3, seed, 5000); c.near(a[0], 0.25, 0.025, "스튜던트 약 25%"); c.near(a[1], 0.05, 0.012, "웰치 5%"); c.ok(ws(40, 10, 3, seed, 5000)[0] < 0.01, "인원을 바꾸면 1% 미만"); ws(25, 25, 3, seed, 5000).forEach((v) => c.near(v, 0.05, 0.012, "인원이 같으면 5% 안팎")); ws(10, 40, 1, seed, 5000).forEach((v) => c.near(v, 0.05, 0.012, "분산이 같으면 5%")); }
{ const r = S.rng(4), B = 4000; let st = 0, we = 0; for (let i = 0; i < B; i++) { const x = S.range(10, () => r.n(0, 3)), y = S.range(40, () => r.n()); st += S.studentT(x, y).p <= 0.05; we += S.welch(x, y).p <= 0.05; } const a = ws(10, 40, 3, 9, 20000); c.near(st / B, a[0], 0.025, "실제 표본: 스튜던트"); c.near(we / B, a[1], 0.013, "실제 표본: 웰치"); }
c.near(2 * Math.sqrt((0.05 * 0.95) / 5000), 0.006, 5e-4, "시뮬레이션 오차 ±0.6%p");
// 두 단계 방식(n = 10/40, 표준편차 1.5/1)
{ const r = S.rng(1), B = 30000, n1 = 10, n2 = 40, d = 48, tc = S.t.inv(0.975, d), fh = S.F.inv(0.975, 9, 39), fl = S.F.inv(0.025, 9, 39), k = [0, 0, 0, 0];
  for (let i = 0; i < B; i++) { const diff = r.n(0, 1.5 / Math.sqrt(n1)) - r.n(0, 1 / Math.sqrt(n2)), v1 = (2.25 * r.gamma(4.5, 2)) / 9, v2 = r.gamma(19.5, 2) / 39, a = v1 / n1, b = v2 / n2, st = Math.abs(diff) / Math.sqrt(((9 * v1 + 39 * v2) / d) * (1 / n1 + 1 / n2)) >= tc, we = S.t.p2(diff / Math.sqrt(a + b), (a + b) ** 2 / ((a * a) / 9 + (b * b) / 39)) <= 0.05, pre = v1 / v2 > fh || v1 / v2 < fl; k[0] += st; k[1] += pre ? we : st; k[2] += we; k[3] += pre; }
  [0.12, 0.09, 0.05, 0.4].forEach((v, i) => c.near(k[i] / B, v, i === 3 ? 0.03 : 0.006, "두 단계 방식")); for (const t of ["항상 스튜던트 t 12%", "고른다 9%", "항상 웰치 t 5%"]) c.has(t, "두 단계 표"); }
// 별점과 만–휘트니
const ex = (a) => a.flatMap((k, i) => Array(k).fill(i + 1)), ra = [20, 20, 30, 20, 10], rb = [5, 15, 32, 28, 20], X = ex(ra), Y = ex(rb), mw = S.mannWhitney(X, Y);
let U = 0; X.forEach((a) => Y.forEach((b) => { U += b > a ? 1 : b === a ? 0.5 : 0; }));
c.ok(S.median(X) === 3 && S.median(Y) === 3 && X.length === 100 && Y.length === 100, "중앙값 3점"); c.near(U, mw.U, 1e-9, "U"); c.has(`U = ${U.toLocaleString("en-US")}`, "U 표기"); c.near(U / 1e4, 0.64, 1e-12, "θ"); c.ok(mw.p < 0.001, "p < 0.001");
[ra, rb].forEach((a, g) => { let x = 110; a.forEach((k, i) => { c.ok(figs[2].includes(`<rect x="${x}" y="${[40, 130][g]}" width="${k * 6}"`) && figs[2].includes(`>${i + 1}점 ${k}<`), "그림 11-3 칸"); x += k * 6; }); });
{ // 모양과 위치 이동: 중앙값은 같아도 θ가 0.5가 아닐 수 있고, 위치만 옮기면 중앙값과 평균이 똑같이 옮겨진다
  const base = [1, 2, 4, 9, 20], sh = base.map((v) => v + 3); c.ok(S.median(sh) - S.median(base) === 3 && Math.abs(S.mean(sh) - S.mean(base) - 3) < 1e-12, "위치 이동"); }
// 주문 금액: 평균과 순위가 반대 방향
const SA = Math.sqrt(2 * Math.log(28 / 22)); c.near(SA, 0.69, 5e-3, "A의 σ"); c.near(22000 * Math.exp(SA * SA / 2), 28000, 1e-6, "A의 평균"); c.ok(24200 * Math.exp(0.08) < 28000 && S.norm.cdf(Math.log(1.1) / Math.hypot(SA, 0.4)) > 0.54, "모집단에서도 반대 방향");
const draw = (seed, m, s) => { const r = S.rng(seed), a = S.range(5000, () => r.lognormal(Math.log(22000), SA)), b = S.range(5000, () => r.lognormal(Math.log(22000 * m), s)); return [S.welch(a, b), S.mannWhitney(a, b)]; };
for (const seed of [1, 2, 3, 4, 5, 6]) { const [t, u] = draw(seed, 1.1, 0.4); c.ok(t.diff < 0 && t.p < 0.05 && u.auc > 0.5 && u.p < 0.05, "방향이 반대이고 모두 유의"); }
for (const seed of [1, 2]) { const [t, u] = draw(seed, 1.2, 0.69); c.ok(t.diff > 0 && u.auc > 0.5, "모양이 같으면 같은 방향"); const [t2, u2] = draw(seed, 1, 0.2); c.near(u2.auc, 0.5, 0.02, "θ ≈ 0.5"); c.ok(t2.diff < -4000, "평균은 크게 다르다"); }
// 분산분석과 투키
const g = [[4, 5, 6], [6, 7, 8], [8, 9, 10]], an = S.anova(g);
c.ok(an.ssb === 24 && an.ssw === 6 && an.F === 12, "24, 6, F = 12"); c.near(an.p, 0.008, 5e-4, "p"); c.near(an.eta2, 0.8, 1e-12, "에타제곱");
const ptukey = (q, k, d) => { const N = 160, lo = S.chi2.inv(1e-7, d), hi = S.chi2.inv(1 - 1e-7, d), dx = (hi - lo) / N; let t = 0; for (let i = 0; i < N; i++) { const x = lo + (i + 0.5) * dx, s = Math.sqrt(x / d); let a = 0; for (let z = -7; z < 7; z += 0.1) a += 0.1 * k * S.norm.pdf(z) * (S.norm.cdf(z) - S.norm.cdf(z - q * s)) ** (k - 1); t += S.chi2.pdf(x, d) * dx * a; } return t; };
{ let a = 3, b = 6; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; ptukey(m, 3, 6) < 0.95 ? (a = m) : (b = m); } const hw = a * Math.sqrt(1 / 3); c.near(hw, 2.51, 6e-3, "투키 반폭"); c.ok(2 < hw && 4 > hw, "A와 C만 0을 벗어난다"); for (const [d, l, r] of [[2, 204.6, 555.4], [4, 344.6, 695.4]]) { c.near(240 + 70 * (d - hw), l, 0.5, "그림 11-4 왼쪽"); c.near(240 + 70 * (d + hw), r, 0.5, "그림 11-4 오른쪽"); c.ok(figs[3].includes(`M${l} `) && figs[3].includes(`H${r}"`), "그림 11-4 선"); } }
{ const pre = new Function(`return ${c.html.match(/const PRE = (\{ diff:.*?\});\n/)[1]}`)(), m = (k) => pre[k].map(S.mean); c.ok(m("diff").join() === m("wide").join(), "두 배치의 평균이 같다"); c.ok(S.anova(pre.wide).F < S.anova(pre.diff).F / 5 && S.anova(pre.same).p > 0.5, "퍼짐이 크면 F가 작다"); }
// 카이제곱
const gof = [120, 98, 105, 110, 92, 135, 140], G = S.chi2Gof(gof, gof.map(() => 1)); c.ok(S.sum(gof) === 800, "800건"); c.has(gof.slice(0, 6).join(", "), "요일별 문의"); c.near(800 / 7, 114.3, 0.05, "기대 도수"); c.near(G.stat, 17.4, 0.05, "적합도"); c.near(G.p, 0.008, 5e-4, "적합도 p");
const T = [[132, 68], [108, 92], [156, 44]], ct = S.chi2Table(T), adj = c.fn("adjResid"), ar = adj(T);
c.near(ct.stat, 25.7, 0.05, "χ²"); c.ok(ct.df === 2 && ct.p < 0.001, "자유도와 p"); c.near(ct.v, 0.21, 5e-3, "V"); T.forEach((r, i) => { c.has(`${r[0]}명 ${r[1]}명 ${(r[0] / 2).toFixed(0)}% ${ct.expected[i][0].toFixed(1)} ${i === 2 ? "+" : i === 1 ? "−" : ""}${Math.abs(ar[i][0]).toFixed(2)}`, "가입 경로 표"); c.near(ar[i][0], -ar[i][1], 1e-9, "열이 둘이면 잔차는 부호만 반대"); });
{ // 2 × 2에서 잔차의 제곱은 χ²과 같다. 무관한 두 변수에서는 잔차의 분산이 1에 가깝다
  const t = [[30, 20], [15, 35]]; c.near(adj(t)[0][0] ** 2, S.chi2Table(t).stat, 1e-9, "잔차² = χ²"); const r = S.rng(6), v = []; for (let k = 0; k < 800; k++) { const q = [[0, 0], [0, 0], [0, 0]]; for (let i = 0; i < 300; i++) q[r.int(3)][r.bern(0.4)]++; v.push(adj(q)[0][0]); } c.near(S.mean(v), 0, 0.12, "잔차 평균"); c.near(S.sd(v), 1, 0.09, "잔차 표준편차"); c.ok(adj([[0, 0], [3, 4]]) === null && adj([[0, 2], [0, 4]]) === null, "합이 0인 줄"); }
c.near(S.chi2Table(T.map((r) => r.map((v) => v * 10))).stat, ct.stat * 10, 1e-8, "× 10이면 χ²도 10배"); c.near(S.chi2Table(T.map((r) => r.map((v) => v * 10))).v, ct.v, 1e-12, "V는 그대로"); c.ok(S.chi2Table([[60, 40], [121, 79], [89, 61]]).p > 0.9, "무관한 표");
// 피셔와 맥니머: 초기하 확률을 정수 조합으로 다시 계산
const F = c.fn("fisherExact"), sm = [[1, 9], [6, 4]], C = (n, k) => { let v = 1; for (let i = 1; i <= k; i++) v = (v * (n - k + i)) / i; return v; };
const pr = S.range(8, (x) => (C(10, x) * C(10, 7 - x)) / C(20, 7)); c.near(F(sm), S.sum(pr.filter((v) => v <= pr[1] + 1e-12)), 1e-10, "피셔"); c.near(F(sm), 0.057, 5e-4, "피셔 p"); c.near(S.chi2Table(sm).p, 0.019, 5e-4, "카이제곱 p"); c.near(Math.min(...S.chi2Table(sm).expected.flat()), 3.5, 1e-12, "기대 도수 3.5"); c.near(F([[4, 0], [0, 4]]), 2 / 70, 1e-10, "홍차 양측"); c.near(F([[5, 5], [5, 5]]), 1, 1e-9, "같은 표");
c.ok(410 + 22 === 432 && 410 + 40 === 450 && 410 + 22 + 40 + 28 === 500, "분류 표"); c.near(432 / 500, 0.864, 1e-12, "A 정확도"); c.near(450 / 500, 0.9, 1e-12, "B 정확도"); c.near(2 * S.binom.cdf(22, 62, 0.5), 0.03, 5e-4, "맥니머"); c.near(S.propTest(432, 500, 450, 500).p, 0.078, 5e-4, "독립으로 본 p"); c.near(18 / 500, 0.036, 1e-12, "3.6%p");
// 군집
const de = 1 + 24 * 0.1; c.near(de, 3.4, 1e-12, "설계 효과"); c.near(200 / de, 59, 0.5, "59명"); c.near(Math.sqrt(de), 1.84, 5e-3, "1.84배"); c.near(2 * S.norm.sf(1.96 / Math.sqrt(de)), 0.29, 5e-3, "29%");
{ const r = S.rng(12), K = 50, m = 25, B = 3000; let hit = 0; for (let b = 0; b < B; b++) { const arm = [0, 1].map(() => { const cm = S.range(K, () => r.n(0, Math.sqrt(0.1 + 0.9 / m))), mean = S.mean(cm), ss = m * S.sum(cm.map((v) => (v - mean) ** 2)) + 0.9 * r.gamma((K * (m - 1)) / 2, 2); return [mean, ss / (K * m - 1) / (K * m)]; }); hit += Math.abs(arm[0][0] - arm[1][0]) / Math.sqrt(arm[0][1] + arm[1][1]) >= 1.96; } c.near(hit / B, 0.29, 0.03, "군집 시뮬레이션: 1종 오류 약 29%"); }
c.ok((figs[4].match(/<circle/g) || []).length === 200 && (figs[4].match(/<rect/g) || []).length === 8, "그림 11-5: 여덟 반 200명");
// 검정 고르기: 모든 조합이 답을 낸다
const pick = c.fn("pickTest"), names = new Set();
for (const y of ["mean", "rank", "cat"]) for (const k of ["two", "many"]) for (const s of ["ind", "pair", "cluster"]) { const o = pick(y, k, s); c.ok(o.name && o.h0 && o.report && o.code.length && o.note, `${y} ${k} ${s}`); names.add(o.name); }
c.ok(/웰치 t/.test(pick("mean", "two", "ind").name) && /대응표본/.test(pick("mean", "two", "pair").name) && /맥니머/.test(pick("cat", "two", "pair").name) && /프리드먼/.test(pick("rank", "many", "pair").name) && /군집마다/.test(pick("mean", "two", "cluster").name), "대표 조합");
c.done();
