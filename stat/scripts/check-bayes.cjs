/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("bayes");
const pc = (v, d = 1) => (v * 100).toFixed(d) + "%", f1 = (v) => (Math.round(v * 10) / 10).toString();
// 세 가설
const th = [0.02, 0.04, 0.06], pr = [0.25, 0.5, 0.25], lk = th.map((t) => S.binom.pmf(7, 100, t)), jt = lk.map((v, i) => v * pr[i]), z = S.sum(jt);
th.forEach((t, i) => c.has(`${pc(t, 0)} ${pr[i].toFixed(2)} ${lk[i].toFixed(4)} ${jt[i].toFixed(4)} ${pc(jt[i] / z)}`, "가설 표")); c.has(`합계 1.00 — ${z.toFixed(4)} 100%`, "합계"); c.near(lk[2] / lk[1], 2.4, 0.05, "가능도 비"); c.has(`${pc(jt[2] / z)} 대 ${pc(jt[1] / z)}`, "사후확률 비교");
[[pr, 0.6, 30], [lk, 0.18, 300], [jt.map((v) => v / z), 0.6, 570]].forEach(([v, mx, x0]) => v.forEach((q, k) => c.ok(c.html.includes(`<rect x="${x0 + 14 + k * 62}" y="${f1(220 - (q / mx) * 165)}"`), "그림 20-1 막대")));
// 베타–이항
c.near(11 / 200, 0.055, 1e-12, "사후평균"); c.near(0.5 * 0.04 + 0.5 * 0.07, 0.055, 1e-12, "가중평균");
{ const n = 4000, g = S.range(n, (i) => (i + 0.5) / n), w = g.map((t) => S.beta.pdf(t, 4, 96) * S.binom.pmf(7, 100, t)), s = S.sum(w); for (const i of [100, 200, 400]) c.near((w[i] / s) * n, S.beta.pdf(g[i], 11, 189), 1e-3, "사전 × 가능도 = Beta(11, 189)"); }
for (const [a, b] of [[1, 1], [2, 48], [40, 960]]) c.has([[8, 100], [80, 1000], [800, 10000]].map(([k, n]) => pc((a + k) / (a + b + n))).join(" "), `사전분포 표 Beta(${a}, ${b})`);
c.near((200 + 800) / 15000, 0.067, 0.001, "가상의 관측 5,000명의 영향"); c.has("4.4%에서 8.8%까지", "범위");
const cap = c.fn("capMean"); // 잘린 베타분포의 평균은 불완전 베타함수의 비로 구할 수 있다
for (const [k, n] of [[0, 10], [1, 10], [3, 100], [8, 100], [40, 1000]]) { const a = k + 1, b = n - k + 1; c.near(cap(k, n, 0.05), ((a / (a + b)) * S.betainc(0.05, a + 1, b)) / S.betainc(0.05, a, b), 2e-5, `잘린 사후평균 ${k}/${n}`); }
for (const [k, n] of [[8000, 100000], [12000, 100000], [0, 100000], [1000, 100000]]) { const v = cap(k, n, 0.05); c.ok(Number.isFinite(v) && v > 0 && v < 0.05, "잘린 사후평균의 범위"); } c.near(cap(8000, 100000, 0.05), 0.05, 1e-4, "5%를 넘지 못한다"); c.near(cap(1000, 100000, 0.05), 0.01, 1e-4, "안쪽이면 참값");
// 신용구간
const lo = S.beta.inv(0.025, 11, 189), hi = S.beta.inv(0.975, 11, 189); c.has(`${(lo * 100).toFixed(1)}~${pc(hi)}다`, "신용구간"); c.has(`Beta(11, 189)에서는 약 ${pc(1 - S.beta.cdf(0.04, 11, 189), 0)}다`, "4%보다 클 확률");
const iv = S.range(101, (k) => [S.beta.inv(0.025, 4 + k, 196 - k), S.beta.inv(0.975, 4 + k, 196 - k)]), cov = (t) => S.sum(iv.map(([a, b], k) => (a <= t && t <= b ? S.binom.pmf(k, 100, t) : 0)));
c.has(`4%일 때는 이 구간이 참값을 포함할 확률이 ${pc(cov(0.04))}지만 12%일 때는 ${pc(cov(0.12))}`, "고정된 참값의 포함확률");
{ const r = S.rng(3); let k = 0; for (let i = 0; i < 40000; i++) { const t = r.beta(4, 96), q = iv[r.binom(100, t)]; if (q[0] <= t && t <= q[1]) k++; } c.near(k / 40000, 0.95, 0.005, "사전분포로 평균 낸 포함확률"); }
// 예측분포
const bb = (k) => Math.exp(S.lnChoose(100, k) + S.gammaln(11 + k) + S.gammaln(289 - k) - S.gammaln(300) - S.gammaln(11) - S.gammaln(189) + S.gammaln(200)), P = S.range(101, bb), B = S.range(101, (k) => S.binom.pmf(k, 100, 0.055));
c.near(S.sum(P), 1, 1e-9, "예측분포의 합"); const sdv = (q) => Math.sqrt(S.sum(q.map((v, k) => v * (k - 5.5) ** 2))), t12 = (q) => S.sum(q.slice(12));
c.has(`이항분포에서 ${sdv(B).toFixed(2)}명`, "이항 표준편차"); c.has(`사후예측분포에서 ${sdv(P).toFixed(2)}명`, "예측 표준편차"); c.has(`이항분포로 계산하면 ${pc(t12(B))}다`, "고정했을 때"); c.has(`구매할 확률은 ${pc(t12(P))}로 약 세 배`, "예측 꼬리"); c.near(t12(P) / t12(B), 3.2, 0.1, "약 세 배");
{ const r = S.rng(8); let k = 0; for (let i = 0; i < 60000; i++) if (r.binom(100, r.beta(11, 189)) >= 12) k++; c.near(k / 60000, t12(P), 0.0025, "예측분포 모의실험"); }
for (const k of [0, 5, 12]) c.ok(c.html.includes(`<rect x="${78 + k * 44}" y="${f1(220 - bb(k) * 1000)}"`) && c.html.includes(`<rect x="${60 + k * 44}" y="${f1(220 - B[k] * 1000)}"`), `그림 20-3 k=${k}`);
// 별점
const s1 = (20 * 4.2 + 15) / 23, s2 = (84 + 2400) / 520, X = (v) => f1(130 + ((v - 4.1) / 0.95) * 610); c.near(s1, 4.3, 0.005, "4.30"); c.near(s2, 4.78, 0.005, "4.78"); c.has(`3/23 = ${pc(3 / 23, 0)}`, "비중"); c.has(`500/520 = ${pc(500 / 520, 0)}`, "비중"); c.ok(c.html.includes(`<circle cx="${X(s1)}" cy="64"`) && c.html.includes(`<circle cx="${X(s2)}" cy="124"`), "그림 20-4");
// 축소 추정
const stores = c.fn("shrinkStores", ["ebPrior"]), mse = (d, f) => S.mean(d[f].map((v, i) => (100 * (v - d.theta[i])) ** 2)), rep = (med, sd, n = 200, s0 = 0) => { const a = S.range(n, (i) => stores(40, med, sd, s0 + i + 1)); return { raw: S.mean(a.map((d) => mse(d, "raw"))), shr: S.mean(a.map((d) => mse(d, "shr"))), M: S.median(a.map((d) => d.M)), worse: S.mean(a.map((d) => d.raw.filter((v, i) => Math.abs(d.shr[i] - d.theta[i]) > Math.abs(v - d.theta[i])).length)), fin: a.every((d) => [d.m, d.M].concat(d.raw, d.shr).every(Number.isFinite)) }; };
for (const [med, sd] of [[200, 0.008], [100, 0.003], [50, 0.02], [50, 0.001], [2000, 0.001]]) { const o = rep(med, sd); c.ok(o.fin && o.shr < o.raw, `축소하면 평균제곱오차가 준다(${med}, ${sd})`); c.ok(o.worse > 0.5, "더 나빠지는 매장도 있다"); }
c.ok(rep(100, 0.003).shr < 0.2 * rep(100, 0.003).raw, "차이가 작고 매장도 작으면 크게 준다"); { const o = rep(2000, 0.02); c.ok(o.shr / o.raw > 0.75 && o.shr / o.raw <= 1.01, "차이와 방문자가 크면 두 방법이 비슷하다"); }
c.ok(rep(200, 0.001).M > 5000 && rep(200, 0.02).M < 200, "차이가 작으면 M이 커진다"); c.near(rep(1000, 0.01, 300).M / (0.0384 / 1e-4 - 1), 1, 0.25, "추정한 M은 참값 근처"); { const a = S.range(60, (i) => stores(40, 200, 0.008, i + 1)); c.ok(S.median(a.map((d) => d.n[d.raw.indexOf(Math.max(...d.raw))])) < 100, "관찰 1등은 대개 작은 매장"); }
// A/B
const ab = c.fn("abDecide"), row = (ka, kb, n) => { const o = ab([1 + ka, 1 + n - ka], [1 + kb, 1 + n - kb]); c.has(`${ka}/${n.toLocaleString("en-US")}, ${kb}/${n.toLocaleString("en-US")} ${pc(o.prob)} ${o.lossB.toFixed(3)}%p ${o.lossA.toFixed(3)}%p`, "A/B 표"); return o; };
const o1 = row(400, 460, 10000), o2 = row(40, 46, 1000), o3 = row(400, 402, 10000);
c.ok(o1.lossB < 0.15 && o1.lossA > 0.15 && o2.lossB < 0.15 && o2.lossA > 0.15 && o3.lossB < 0.15 && o3.lossA < 0.15, "기준 0.15%p"); c.ok(o1.lossB < 0.05 && Math.min(o2.lossA, o2.lossB, o3.lossA, o3.lossB) > 0.05, "기준 0.05%p");
c.near(o1.lossA - o1.lossB, (461 / 10002 - 401 / 10002) * 100, 1e-5, "L_A − L_B = 사후평균의 차이");
const str = ab([800, 19200], [860, 19140]); c.has(`98.2%에서 ${pc(str.prob)}로, A를 고를 때의 기대 손실은 ${o1.lossA.toFixed(2)}%포인트에서 ${str.lossA.toFixed(2)}%포인트`, "강한 사전분포");
{ const e = ab([2001, 48001], [2001, 48001]); c.near(e.prob, 0.5, 1e-4, "같으면 50%"); c.ok(e.lossA < 0.05 && ab([401, 9601], [401, 9601]).lossA > 0.05, "방문자가 많으면 어느 쪽이든 된다"); }
for (const [A, B2] of [[[401, 9601], [461, 9541]], [[2, 100], [11, 91]]]) { const r = S.rng(5), N = 60000; let p = 0, la = 0, lb = 0; for (let i = 0; i < N; i++) { const a = r.beta(...A), b = r.beta(...B2); if (b > a) p++; la += Math.max(b - a, 0); lb += Math.max(a - b, 0); } const o = ab(A, B2); c.near(p / N, o.prob, 0.005, "몬테카를로 확률"); c.near((la / N) * 100, o.lossA, 0.03, "몬테카를로 손실 A"); c.near((lb / N) * 100, o.lossB, 0.01, "몬테카를로 손실 B"); }
for (const A of [[2, 100], [401, 99701], [5001, 45001]]) for (const B2 of [[2, 100], [11, 91], [501, 49501]]) { const o = ab(A, B2); c.ok([o.prob, o.lossA, o.lossB].every((v) => Number.isFinite(v) && v >= 0) && o.prob <= 1, "극단값"); }
// 중간에 멈추기
const peek = c.fn("peekSim"); for (const [L, v] of [[1, 0.1], [5, 0.26], [20, 0.42]]) { c.near(peek(L, "zero", "flat", 7, 20000).stopped, v, 0.011, `A/A ${L}번`); c.has(`약 ${v * 100}%`, "본문의 비율"); }
c.ok(peek(20, "zero", "match", 7, 8000).stopped < 0.2, "회의적인 사전분포는 잘못된 선언을 줄인다");
for (const seed of [1, 2, 3]) { const a = peek(28, "spread", "match", seed, 12000), b = peek(28, "spread", "flat", seed, 12000); c.near(a.right, a.claim, 0.015, "맞는 사전분포는 보정된다"); c.near(a.claim, 0.96, 0.005, "96%"); c.near(b.right, 0.86, 0.02, "평평하면 약 86%"); c.near(b.claim, 0.97, 0.005, "약 97%"); }
c.near(Math.sqrt((2 * 0.04 * 0.96) / 1000) * 100, 0.88, 0.005, "하루치 표준오차"); c.ok(peek(1, "zero", "match", 1, 500).paths.length === 60, "선 60개");
// 코드와 퀴즈
c.has(`# 0.055, (${lo.toFixed(4)}, ${hi.toFixed(4)}), ${(1 - S.beta.cdf(0.04, 11, 189)).toFixed(3)}`, "beta.interval"); c.has(`12명 이상: ${t12(P).toFixed(4)}`, "betabinom.sf"); c.has(`약 ${o1.prob.toFixed(3)}`, "prob_b"); c.has(`약 ${o1.lossB.toFixed(3)} (%포인트)`, "loss_b"); c.has(`약 ${o1.lossA.toFixed(3)} (%포인트)`, "loss_a");
c.near(18 / 300, 0.06, 1e-12, "퀴즈 1"); c.near(18 / 315, 0.057, 5e-4, "퀴즈 1 오답"); c.near(15 / 200, 0.075, 1e-12, "표본비율");
c.done();
