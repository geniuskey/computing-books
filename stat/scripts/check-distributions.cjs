/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("distributions");
const pc = (v, d = 1) => (v * 100).toFixed(d) + "%", f1 = (v) => (Math.round(v * 10) / 10).toString();
// 고객센터: 평균 4건
const tail = 1 - S.pois.cdf(8, 4);
c.near(S.sum(S.range(60, (k) => S.pois.pmf(k + 9, 4))), tail, 1e-12, "꼬리 합"); c.has(`9건 이상 들어올 확률은 약 ${pc(tail)}`, "꼬리"); c.has(`1 − (1 − ${tail.toFixed(4)})24 ≈ ${pc(1 - (1 - tail) ** 24, 0)}`, "24시간");
// 밀도
c.has(`밀도는 약 ${S.norm.pdf(10, 10, 0.1).toFixed(2)}`, "최대 밀도"); const mid = S.norm.cdf(10.05, 10, 0.1) - S.norm.cdf(9.95, 10, 0.1);
c.has(`넓이인 ${pc(mid)}`, "구간 확률"); c.has(`${S.norm.cdf(0.5).toFixed(3)} − ${S.norm.cdf(-0.5).toFixed(3)}`, "누적분포"); c.near(S.sum(S.linspace(9.95005, 10.04995, 1000).map((x) => S.norm.pdf(x, 10, 0.1) * 1e-4)), mid, 1e-6, "수치 적분");
// 이항
c.has(`0.96100 ≈ ${pc(S.binom.pmf(0, 100, 0.04))}`, "구매자 0명");
const sd = Math.sqrt(1e4 * 0.04 * 0.96); c.near(sd, 19.6, 0.01, "표준편차"); c.has(`${Math.round(400 - 2 * sd)}~${Math.round(400 + 2 * sd)}명`, "하루 구매자");
c.near(5000 * 0.02 * 0.98 + 5000 * 0.06 * 0.94, 380, 1e-9, "섞인 확률"); c.near(1e4 * 0.04 * 0.96, 384, 1e-9, "같은 확률");
c.near(Math.sqrt((1e4 * 0.03 * 0.97 + 1e4 * 0.05 * 0.95) / 2 + 100 ** 2), 102, 0.2, "날마다 다른 확률");
{ const r = S.rng(5), x = S.range(4000, () => r.binom(10000, r() < 0.5 ? 0.03 : 0.05)); c.near(S.sd(x), 102, 2, "모의실험"); }
// 이항 → 포아송
const tv = c.fn("tvDist");
for (const n of [10, 100, 1000]) c.near(tv(n, 4), 0.5 * S.sum(S.range(80, (k) => Math.abs(S.binom.pmf(k, n, 4 / n) - S.pois.pmf(k, 4)))), 1e-9, `총변동 n=${n}`);
c.has(`n = 100이면 ${(tv(100, 4) * 100).toFixed(1)}%포인트, n = 1,000이면 ${(tv(1000, 4) * 100).toFixed(2)}%포인트`, "차이");
for (let l = 1; l <= 10; l++) for (const n of [10, 20, 10000]) c.ok(Number.isFinite(tv(n, l)) && tv(n, l) <= 1, "총변동 범위");
// 과산포
c.near(Math.sqrt(40), 6.3, 0.05, "√40"); c.has("1 + 0.2² × 40 = 2.6배", "과산포"); c.near(1 + 0.04 * 40, 2.6, 1e-12, "2.6"); c.near(Math.sqrt(40 * 2.6), 10.2, 0.01, "√104");
const od = c.fn("odSim");
for (const [mu, cv] of [[40, 0], [40, 0.2], [100, 0.5], [5, 0.3]]) { const x = od(mu, cv, 9, 40000); c.near(S.mean(x) / mu, 1, 0.02, "평균"); c.near(S.variance(x) / mu / (1 + cv * cv * mu), 1, 0.04, "분산/평균"); }
const alarms = (cv) => S.range(12, (s) => od(40, cv, s + 4, 365).filter((v) => Math.abs(v - 40) > 3 * Math.sqrt(40)).length);
c.ok(Math.max(...alarms(0)) <= 4, "포아송이면 경보가 거의 없다"); c.ok(Math.min(...alarms(0.2)) >= 12 && Math.max(...alarms(0.2)) <= 35, "c=20%면 스무 번 안팎");
// 지수
c.near(Math.exp(-2), 0.135, 5e-4, "30분 초과"); c.has(`5분 이하일 확률도 ${pc(S.expo.cdf(5, 15))}`, "5분 이하");
{ const r = S.rng(3), t = S.range(60000, () => r.exp(15)).filter((v) => v > 10).map((v) => v - 10); c.near(S.mean(t), 15, 0.3, "무기억성"); }
// 정규
[[1, "68.3%"], [2, "95.4%"], [3, "99.7%"]].forEach(([z, s]) => c.has(s, pc(2 * S.norm.cdf(z) - 1))); c.near(S.norm.inv(0.975), 1.96, 5e-5, "1.96");
c.has(`약 ${pc(2 * S.norm.sf(2.5), 2)}다`, "규격 밖"); c.has(`정규분포에서 ${pc(S.norm.sf(3), 2)}지만`, "3σ"); c.near(Math.exp(-4), 0.0183, 5e-5, "지수 3σ"); c.near(Math.exp(-4) / S.norm.sf(3), 14, 0.5, "14배");
// 로그정규
const s = Math.sqrt(2 * Math.log(28 / 22)), m = Math.log(22000), osd = 28000 * Math.sqrt(Math.exp(s * s) - 1);
c.near(s, 0.694, 6e-4, "σ"); c.near(Math.exp(s), 2, 0.005, "e^σ"); c.near(22000 / Math.exp(s), 11000, 50, "하한"); c.near(22000 * Math.exp(s), 44000, 100, "상한"); c.near(osd, 22000, 100, "표준편차");
c.has(`주문의 ${pc(S.norm.cdf(0, 28000, osd))}가 음수`, "음수 주문"); c.has(`로그정규분포에서 ${pc(1 - S.lognorm.cdf(1e5, m, s), 2)}`, "10만 원"); c.has(`이 정규분포에서는 ${pc(S.norm.sf(1e5, 28000, osd), 2)}`, "정규의 꼬리");
c.near((1 / 0.7) ** 12, 72, 0.5, "72배"); c.near(0.7 ** 12, 0.014, 5e-4, "0.014배"); c.near(1 / 0.7, 1.43, 0.005, "1.43");
const mx = c.fn("mixSim"), mm = c.fn("mixMoments");
for (const [mode, k] of [["add", 1], ["add", 12], ["mul", 1], ["mul", 12]]) { const x = mx(mode, k, 8, 40000), t = mm(mode, k); c.near(S.mean(x) / t.mean, 1, 0.02, `${mode} 평균`); c.near(S.sd(x) / t.sd, 1, 0.06, `${mode} 표준편차`); }
c.ok(Math.abs(S.skew(mx("add", 12, 2, 4000))) < 0.15 && S.skew(mx("mul", 12, 2, 4000)) > 1.5 && Math.abs(S.skew(mx("mul", 12, 2, 4000).map(Math.log))) < 0.15, "더하기·곱하기의 왜도");
// 두꺼운 꼬리
c.near(2 ** -1.5, 0.35, 0.005, "0.35배"); c.ok(S.norm.sf(6) / S.norm.sf(3) < 1e-6, "6σ와 3σ");
c.has(`지수 ${pc(2 ** -10, 2)}, 로그정규(σ = 1) ${pc(S.norm.sf(Math.log(10)), 2)}, 파레토(α = 1.5) ${pc(0.5 * 10 ** -1.5, 2)}`, "10배"); c.has(`로그정규가 ${pc(S.norm.sf(Math.log(100)), 4)}, 파레토가 ${pc(0.5 * 100 ** -1.5, 2)}`, "100배");
const run = c.fn("runMean"), mu11 = (10 / 2 ** (1 / 1.1)) * 11;
const end = S.range(60, (i) => run("pareto", 1.1, 700 + i, 10000)); c.ok(end.filter((v) => v.mean < mu11).length > 48, "대부분 이론 평균보다 작다"); c.ok(Math.max(...end.map((v) => v.mean)) > 2 * Math.min(...end.map((v) => v.mean)), "표본평균이 크게 다르다");
c.ok(S.range(20, (i) => run("pareto", 3, 700 + i, 10000).mean).every((v) => Math.abs(v / ((10 / 2 ** (1 / 3)) * 1.5) - 1) < 0.06), "α=3은 안정"); c.ok(end.every((v) => v.path.length > 100 && v.path[v.path.length - 1][0] === 10000), "경로");
// QQ
const qp = c.fn("qqPoints"), qe = c.fn("qqEnvelope"), outs = (g, n) => { const e = qe(n, 400, 1234); return S.mean(S.range(40, (k) => { const r = S.rng(50 + k); return qp(S.range(n, () => g(r))).filter((q, i) => q[1] < e[i][0] || q[1] > e[i][1]).length / n; })); };
c.near(outs((r) => r.n(), 50), 0.05, 0.03, "정규 표본이 띠를 벗어나는 비율"); c.ok(outs((r) => r.lognormal(0, 0.6), 10) < 0.35, "작은 표본에서는 놓친다");
[(r) => r.lognormal(0, 0.6), (r) => r.t(3), (r) => r()].forEach((g) => c.ok(outs(g, 200) > 0.3, "큰 표본에서는 보인다")); c.near(qp([3, 1, 2])[1][0], 0, 1e-12, "가운데 분위수");
// 코드
c.has(tail.toFixed(4), "poisson.sf"); c.has(`0명: ${S.binom.pmf(0, 100, 0.04).toFixed(4)}`, "binom.pmf"); c.has(`초과: ${Math.exp(-2).toFixed(4)}`, "expon.sf"); c.has(`중앙값: ${(1 - S.lognorm.cdf(1e5, m, 0.6945)).toFixed(4)}`, "lognorm.sf");
// 그림 좌표
for (const k of [0, 4, 9]) c.ok(c.html.includes(`<rect x="${70 + k * 50}" y="${f1(230 - S.pois.pmf(k, 4) * 900)}"`), `그림 6-1 막대 ${k}`);
c.ok(c.html.includes(`V${f1(240 - S.norm.cdf(0.5) * 190)} H460`) && c.html.includes(`V${f1(240 - S.norm.cdf(-0.5) * 190)} H460`), "그림 6-2 누적분포");
{ const r = S.rng(5), e = []; for (let t = r.exp(15); t < 360; t += r.exp(15)) e.push(t); e.forEach((t) => c.ok(c.html.includes(`<circle cx="${f1(40 + 2 * t)}" cy="110"`), "그림 6-3 문의")); S.range(6, (h) => c.ok(c.html.includes(`<text x="${100 + h * 120}" y="72">${e.filter((t) => Math.floor(t / 60) === h).length}건`), "그림 6-3 건수")); c.has(`가장 긴 간격 ${Math.round(Math.max(...e.slice(1).map((t, i) => t - e[i])))}분`, "그림 6-3 간격"); }
c.ok(c.html.includes(`400,${f1(205 - S.norm.pdf(0) * 440)}`) && c.html.includes(`495,${f1(205 - S.norm.pdf(1) * 440)}`), "그림 6-4"); c.ok(c.html.includes(`415,${f1(30 - Math.log10(S.norm.sf(Math.log(10))) * 46)}`) && c.html.includes(`740,${f1(30 - Math.log10(5e-4) * 46)}`), "그림 6-5");
c.done();
