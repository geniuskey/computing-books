/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("interval");
const pc = (v, d = 1) => (v * 100).toFixed(d) + "%", f1 = (v) => (Math.round(v * 10) / 10).toString(), minus = (s) => s.replace("-", "−");
const rng = (o, d = 1) => `${pc(o.lo, d)}~${pc(o.hi, d)}`;
// 전환율 두 개
c.has(`500명 중 23명 ${pc(23 / 500)} ${rng(S.ciProp(23, 500))}`, "500명"); c.has(`50,000명 중 2,300명 ${pc(2300 / 50000)} ${rng(S.ciProp(2300, 50000))}`, "50,000명");
// 임계값과 배송 자료
c.has([4, 9, 29, 99].map((d) => S.t.inv(0.975, d).toFixed(3)).join(" ") + " 1.960", "t 임계값 표");
const x = [31, 42, 38, 55, 47, 36, 44, 62, 40, 45], ci = S.ciMean(x), s = S.sd(x);
c.has(x.join(", ") + "시간이었다고", "자료"); c.has(`평균은 ${ci.mean.toFixed(1)}시간, 표준편차는 ${s.toFixed(2)}시간, 표준오차는 ${s.toFixed(2)} ÷ √10 ≈ ${ci.se.toFixed(2)}시간`, "요약"); c.has(`오차한계는 ${ci.moe.toFixed(1)}시간이고, 95% 신뢰구간은 ${ci.lo.toFixed(1)}~${ci.hi.toFixed(1)}시간`, "구간"); c.has(`오차한계가 ${(1.96 * ci.se).toFixed(1)}시간으로`, "z 구간");
c.has(`10건 중 ${x.filter((v) => v < ci.lo || v > ci.hi).length}건(${x.filter((v) => v < ci.lo || v > ci.hi).sort((a, b) => a - b).join(", ")}시간)`, "구간 밖의 배송");
c.near(2 * S.norm.cdf(1.959964 / Math.SQRT2) - 1, 0.83, 0.005, "새 평균이 들어갈 확률");
{ const r = S.rng(4); let k = 0; for (let i = 0; i < 40000; i++) if (Math.abs(r.n() - r.n()) < 1.96) k++; c.near(k / 40000, 0.834, 0.008, "모의실험"); }
// 신뢰수준
c.has(`90%에서 ${S.norm.inv(0.95).toFixed(3)}, 95%에서 ${S.norm.inv(0.975).toFixed(3)}, 99%에서 ${S.norm.inv(0.995).toFixed(3)}`, "z 임계값"); const w = S.norm.inv(0.995) / S.norm.inv(0.975); c.near(w, 1.31, 0.005, "31%"); c.near(w * w, 1.73, 0.005, "1.73배");
// 포함 비율
const batch = c.fn("ciBatch", ["ciPop"]), cov = (k, n, q, m, seed = 5, R = 12000) => { const o = batch(k, n, q, m, seed, R); return [o.filter((v) => !v.miss).length / R, o.filter((v) => v.miss < 0).length / R, o.filter((v) => v.miss > 0).length / R]; };
for (const q of [0.8, 0.95, 0.99]) c.near(cov("norm", 5, q, "t")[0], q, 0.012, `정규 t 구간 ${q}`);
c.near(cov("norm", 5, 0.95, "z")[0], 1 - S.t.p2(S.norm.inv(0.975), 4), 0.01, "z 임계값"); c.near(1 - S.t.p2(S.norm.inv(0.975), 4), 0.88, 0.005, "약 88%");
for (const seed of [1, 2, 3]) { const o = cov("order", 10, 0.95, "t", seed, 5000); c.near(o[0], 0.9, 0.015, "주문 금액 n=10"); c.ok(o[1] > 10 * o[2], "대부분 아래로 빗나간다"); }
c.ok(cov("order", 200, 0.95, "t", 1, 4000)[0] > 0.935 && cov("skew", 10, 0.95, "t")[0] < cov("order", 10, 0.95, "t")[0], "n이 커지면 나아지고 더 치우치면 나빠진다");
// 비율
for (const [k, n] of [[0, 20], [1, 10], [4, 100]]) c.has(minus(`${n}명 중 ${k}명 ${rng(S.ciProp(k, n, 0.95, "wald"))} ${rng(S.ciProp(k, n))}`), `${k}/${n}`);
const pcv = c.fn("propCoverage"), one = (n, p, m) => { let t = 0; for (let k = 0; k <= n; k++) { const o = S.ciProp(k, n, 0.95, m); if (o.lo <= p && p <= o.hi) t += S.binom.pmf(k, n, p); } return t; };
for (const m of ["wald", "wilson"]) for (const [n, p] of [[5, 0.01], [50, 0.04], [200, 0.5], [120, 0.97]]) c.near(pcv(n, 0.95, m, [p])[0], one(n, p, m), 1e-9, `정확한 포함확률 ${m} ${n} ${p}`);
c.has(`실제 포함확률은 ${pc(one(50, 0.04, "wald"))}이고, 윌슨 구간은 ${pc(one(50, 0.04, "wilson"))}`, "n=50, p=0.04");
{ const r = S.rng(6); let k = 0; for (let i = 0; i < 20000; i++) { const o = S.ciProp(r.binom(50, 0.04), 50, 0.95, "wald"); if (o.lo <= 0.04 && 0.04 <= o.hi) k++; } c.near(k / 20000, one(50, 0.04, "wald"), 0.01, "모의실험으로 확인"); }
for (const n of [5, 50, 200]) { const g = S.linspace(0.002, 0.998, 201), a = S.mean(pcv(n, 0.95, "wald", g)), b = S.mean(pcv(n, 0.95, "wilson", g)); c.ok(b > a && Math.abs(b - 0.95) < 0.015, `평균 포함확률 n=${n}`); } c.ok(pcv(200, 0.95, "wald", [0.01])[0] < 0.9, "n=200이어도 끝에서는 낮다");
for (const p of ["lo", "hi"]) { const e = S.ciProp(4, 100)[p]; c.near(Math.abs(0.04 - e), S.norm.inv(0.975) * Math.sqrt((e * (1 - e)) / 100), 1e-12, "윌슨의 정의"); }
// 3의 법칙
c.near(-Math.log(0.05), 3, 0.005, "−ln 0.05"); c.has(`정확히는 ${pc(1 - 0.05 ** (1 / 300), 2)}`, "0/300"); c.has(`근삿값이 ${pc(3 / 20, 0)}, 정확한 값이 ${pc(1 - 0.05 ** (1 / 20))}`, "0/20"); c.has(`윌슨 상한 ${pc(S.ciProp(0, 20).hi)}`, "윌슨 상한"); c.near(3 / 600, 0.005, 1e-12, "퀴즈 3의 법칙");
// 여론조사
const gv = c.fn("gapVar"), moe = (v) => 196 * Math.sqrt(v), m1 = moe(0.25 / 1000), m2 = moe((0.42 * 0.58 + 0.39 * 0.61) / 1000), m3 = moe(gv(0.42, 0.39, 1000));
[m1, m2, m3].forEach((m) => c.has(minus(`±${m.toFixed(1)}%p ${(3 - m).toFixed(1)}~+${(3 + m).toFixed(1)}%p`), "격차 표")); c.near(gv(0.42, 0.39, 1000), (0.42 * 0.58 + 0.39 * 0.61 + 2 * 0.42 * 0.39) / 1000, 1e-15, "분산 공식"); c.ok(5 < m3, "격차 5%p도 0을 포함");
c.has(`±${moe(gv(0.1, 0.06, 1000)).toFixed(1)}%포인트로 3.1보다 오히려 작다`, "10%와 6%"); c.has(`약 ±${moe(0.5 / 1000).toFixed(1)}%포인트다`, "두 조사의 변화"); c.near(Math.sqrt(1.5), 1.22, 0.005, "설계효과 1.5"); c.near(moe(gv(0.45, 0.41, 1000)), 5.7, 0.05, "퀴즈 격차"); c.near(moe((0.45 * 0.55 + 0.41 * 0.59) / 1000), 4.3, 0.05, "퀴즈 오답");
const poll = c.fn("pollSim");
for (const [a, b, n] of [[0.42, 0.39, 1000], [0.1, 0.06, 1000], [0.6, 0.4, 300]]) { const g = poll(a, b, n, 3, 12000); c.near(S.variance(g) / gv(a, b, n), 1, 0.05, "다항분포의 격차 분산"); c.near(S.mean(g), a - b, 0.003, "격차의 평균"); }
for (const seed of [1, 2, 3, 4]) c.near(poll(0.42, 0.39, 1000, seed, 4000).filter((v) => v <= 0).length / 4000, 1 / 7, 0.02, "B가 앞서거나 같은 조사는 일곱 번에 한 번쯤");
// 겹치는 구간
const A = S.ciProp(400, 10000, 0.95, "wald"), B = S.ciProp(460, 10000, 0.95, "wald"), D = S.propTest(400, 10000, 460, 10000);
c.has(`A가 ${(A.lo * 100).toFixed(2)}~${pc(A.hi, 2)}, B가 ${(B.lo * 100).toFixed(2)}~${pc(B.hi, 2)}`, "각각의 구간"); c.has(`${(B.lo * 100).toFixed(2)}~${pc(A.hi, 2)}에서 겹친다`, "겹친 부분"); c.has(`${(D.lo * 100).toFixed(2)}~${(D.hi * 100).toFixed(2)}%포인트로 0을 포함하지 않는다`, "차이의 구간");
for (const [a, b] of [[A, S.ciProp(400, 10000)], [B, S.ciProp(460, 10000)]]) c.ok(Math.abs(a.lo - b.lo) < 5e-4 && Math.abs(a.hi - b.hi) < 5e-4, "윌슨과 거의 같다");
const r2 = 1.96 * Math.SQRT2; c.near(r2, 2.77, 0.005, "2.77"); c.near(2 * 1.96, 3.92, 1e-12, "3.92"); c.has(`약 ${(3.3 - r2).toFixed(2)}~${(3.3 + r2).toFixed(2)}`, "예측 문제"); c.ok(2.7 < r2 && 2.8 > r2 && 3.9 < 3.92 && 4 > 3.92, "해볼 것의 경계");
// 부트스트랩
const X = [9, 12, 14, 16, 19, 21, 24, 28, 33, 41, 58, 96]; c.ok(c.html.includes(`X = [${X.join(", ")}]`), "주문 자료"); c.near((11 / 12) ** 12, 0.35, 0.005, "한 번도 안 뽑힐 확률"); c.near(1 - (11 / 12) ** 12, 0.65, 0.005, "최댓값이 뽑힐 확률"); c.near(1 - Math.exp(-1), 0.63, 0.005, "63%");
for (const seed of [3, 4, 5]) { const b = S.bootstrap(X, S.mean, { B: 2000, seed }), m = S.bootstrap(X, (v) => Math.max(...v), { B: 2000, seed }); c.ok(b.hi - b.est > b.est - b.lo, "오른쪽이 더 길다"); c.near(m.reps.filter((v) => v === 96).length / 2000, 0.65, 0.035, "최댓값의 비중"); c.ok(m.hi === 96, "상한 = 표본의 최댓값"); }
const bc = (n, sg, seed) => { const g = S.rng(seed), N = 900, K = 400, mu = sg ? Math.exp((sg * sg) / 2) : 0; let k = 0; for (let i = 0; i < N; i++) { const y = S.range(n, () => (sg ? g.lognormal(0, sg) : g.n())), reps = new Float64Array(K); for (let b = 0; b < K; b++) { let t = 0; for (let j = 0; j < n; j++) t += y[g.int(n)]; reps[b] = t / n; } reps.sort(); if (reps[10] <= mu && mu <= reps[389]) k++; } return k / N; };
const sg = Math.sqrt(2 * Math.log(28 / 22)); c.near(bc(10, 0, 2), 0.9, 0.025, "백분위수 구간 정규 n=10"); c.near(bc(10, sg, 3), 0.85, 0.03, "주문 금액 n=10"); c.near(bc(30, sg, 4), 0.9, 0.025, "주문 금액 n=30");
// 예측구간
const pi = (n) => S.t.inv(0.975, n - 1) * s * Math.sqrt(1 + 1 / n), cm = (n) => (S.t.inv(0.975, n - 1) * s) / Math.sqrt(n);
c.has(`예측구간은 ${(44 - pi(10)).toFixed(1)}~${(44 + pi(10)).toFixed(1)}시간`, "예측구간"); c.near(1.96 * s, 17.8, 0.05, "±17.8"); [10, 100, 1000].forEach((n) => c.has(`신뢰 ±${cm(n).toFixed(1)} · 예측 ±${pi(n).toFixed(1)}`, `그림 8-5 n=${n}`));
{ const g = S.rng(7); let k = 0; const q = S.t.inv(0.975, 9) * Math.sqrt(1.1); for (let i = 0; i < 8000; i++) { const y = S.range(10, () => g.n()); if (Math.abs(g.n() - S.mean(y)) <= q * S.sd(y)) k++; } c.near(k / 8000, 0.95, 0.015, "예측구간의 포함 비율"); }
// 코드와 그림
c.has(`(${S.ciProp(4, 100).lo.toFixed(4)}, ${S.ciProp(4, 100).hi.toFixed(4)})`, "proportion_confint"); c.has(`(${D.lo.toFixed(4)}, ${D.hi.toFixed(4)})`, "confint_proportions_2indep"); c.has(`# (${ci.lo.toFixed(1)}, ${ci.hi.toFixed(1)})`, "t.interval");
[0.6, -1.5, 2.5].forEach((z, i) => c.ok(c.html.includes(`<path d="M${f1(400 + 80 * (z - 1.96))} ${222 + i * 38} H${f1(400 + 80 * (z + 1.96))}`), "그림 8-1")); c.ok(Math.abs(0.6) < 1.96 && Math.abs(-1.5) < 1.96 && 2.5 > 1.96, "그림 8-1 포함 여부");
c.ok(c.html.includes(`400,${f1(225 - 460 * S.t.pdf(0, 4))}`) && c.html.includes(`<path d="M${f1(400 + 75 * S.t.inv(0.975, 4))} ${f1(225 - 460 * S.t.pdf(S.t.inv(0.975, 4), 4))} V232"`), "그림 8-2");
{ const P = (v) => f1(130 + ((v * 100 - 3.4) / 1.8) * 600), Q = (v) => f1(130 + ((v * 100 + 0.4) / 1.8) * 600); c.ok(c.html.includes(`<path d="M${P(A.lo)} 48 H${P(A.hi)}`) && c.html.includes(`<path d="M${P(B.lo)} 90 H${P(B.hi)}`) && c.html.includes(`<path d="M${Q(D.lo)} 191 H${Q(D.hi)}`), "그림 8-3"); const T = (v) => f1(150 + ((v - 18) / 52) * 600); c.ok([10, 100, 1000].every((n, i) => c.html.includes(`<path d="M${T(44 - cm(n))} ${62 + i * 56} H${T(44 + cm(n))}"`)), "그림 8-5 좌표"); }
c.done();
