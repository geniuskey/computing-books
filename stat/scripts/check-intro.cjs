/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("intro");
const pc = (v, d = 1) => (v * 100).toFixed(d) + "%", se = (n, p = 0.04) => Math.sqrt((p * (1 - p)) / n);
// 첫 장면과 흔들림
c.near(0.042 / 0.038 - 1, 0.105, 5e-4, "10.5% 상승"); c.has("하루 만에 10.5% 상승", "첫 장면");
c.has(`약 ${(se(10000) * 100).toFixed(3)}%p`, "표준편차 식"); c.near(se(10000), 0.00196, 5e-6, "0.00196");
for (const n of [1000, 10000, 100000]) c.has(`${n.toLocaleString("en-US")}명 ${(se(n) * 100).toFixed(2)}%p ${((0.04 - 1.96 * se(n)) * 100).toFixed(1)}~${((0.04 + 1.96 * se(n)) * 100).toFixed(1)}%`, "흔들림 표");
{ // 30일의 최댓값과 최솟값 차이: 시뮬레이터 함수로 되풀이한다
  const days = c.fn("conversionDays"), gap = S.range(1500, (i) => { const d = days(30, 10000, 0.04, 1000 + i); return (Math.max(...d) - Math.min(...d)) * 100; });
  c.near(S.mean(gap), 0.8, 0.03, "30일의 차이"); c.ok(gap.filter((g) => g >= 0.55 && g <= 1.05).length / gap.length > 0.85, "대부분 0.6~1.0%p");
}
// 이틀의 차이: 두 이항분포의 모든 조합을 더한다. P(after − before ≥ cut)
function tail(n, p1, p2, cut) {
  const lo = Math.max(0, Math.floor(n * p1 - 9 * Math.sqrt(n * p1))), hi = Math.ceil(n * p2 + 9 * Math.sqrt(n * p2)), b = [], up = [];
  for (let k = lo; k <= hi; k++) b.push(S.binom.pmf(k, n, p2));
  for (let i = b.length - 1, s = 0; i >= 0; i--) up[i] = s += b[i];
  let q = 0; for (let k = lo; k <= hi; k++) { const j = k - lo + cut; if (j < b.length) q += S.binom.pmf(k, n, p1) * up[Math.max(0, j)]; }
  return q;
}
const count = c.fn("alarmCount");
c.ok(count(0.004, 10000) === 40 && count(0.002, 10000) === 20 && count(0.0035, 2000) === 7 && count(0.0025, 3000) === 8, "기준선을 사람 수로 바꾸기");
const f0 = tail(10000, 0.04, 0.04, 40);
c.has(`높게 나올 확률은 ${pc(f0)}`, "한쪽"); c.has(`더 오를 확률은 ${pc(f0)}`, "마지막 절"); c.has(`차이 날 확률은 ${pc(2 * f0)}`, "양쪽"); c.has(`1년에 약 ${Math.round(f0 * 365)}번`, "1년의 오경보");
c.near(tail(10000, 0.04, 0.044, 40), 0.5, 0.02, "기준선 0.4에서 절반"); c.near(tail(10000, 0.04, 0.044, 60), 0.25, 0.01, "기준선 0.6에서 1/4"); c.ok(tail(10000, 0.04, 0.04, 60) < f0 / 4, "오경보가 크게 준다");
c.ok(tail(40000, 0.04, 0.04, 160) < 0.005, "40,000명: 오경보가 거의 없다"); c.near(tail(40000, 0.04, 0.044, 160), 0.5, 0.01, "40,000명: 여전히 절반");
c.ok(tail(40000, 0.04, 0.04, 80) < 0.1 && tail(40000, 0.04, 0.044, 80) > 0.9, "기준선 0.2%p: 오경보 10% 미만, 탐지 90% 초과");
{ const o = c.fn("alarmSim")(10000, 0.004, 5, 6000), rate = (a) => a.filter((k) => k >= 40).length / a.length; c.near(rate(o.same), f0, 0.015, "시뮬레이터 오경보"); c.near(rate(o.lift), tail(10000, 0.04, 0.044, 40), 0.025, "시뮬레이터 탐지"); }
// 그림 1-1: x = x0 + 6 + (일 − 1) × 198/19, y = 230 − (전환율% − 2.5) × 60
{ const r = S.rng(11); [1000, 10000, 100000].forEach((n, k) => { const d = S.range(20, (i) => (r.binom(n, i < 10 ? 0.04 : 0.043) / n) * 100); [0, 9, 10, 19].forEach((i) => { const x = +(76 + k * 245 + (i * 198) / 19).toFixed(1), y = +(230 - (d[i] - 2.5) * 60).toFixed(1); c.ok(c.html.includes(`cx="${x}" cy="${y}"`), `그림 1-1 점 n=${n} ${i + 1}일 (${x}, ${y})`); }); c.has(`잡음의 표준편차 ${(se(n) * 100).toFixed(2)}%p`, "그림 1-1"); }); }
// 연속 구간: 현재 구간 길이를 상태로 둔 정확한 계산. 100번 던져 가장 긴 구간이 k보다 짧을 확률
function below(k, n = 100) { let f = new Array(k).fill(0); f[1] = 1; for (let i = 2; i <= n; i++) { const g = new Array(k).fill(0); for (let j = 1; j < k; j++) { g[1] += f[j] / 2; if (j + 1 < k) g[j + 1] += f[j] / 2; } f = g; } return S.sum(f); }
c.has(`나올 확률은 ${pc(1 - below(5))}이고`, "5번 이상"); c.has(`나올 확률도 ${pc(1 - below(7))}다`, "7번 이상"); c.has(`끝날 확률은 ${pc(below(5))}뿐`, "4번 이하");
for (let k = 4; k <= 12; k++) { const p = k === 12 ? 1 - below(12) : k === 4 ? below(5) : below(k + 1) - below(k); c.has(pc(p), `그림 1-2 k=${k}`); c.ok(c.html.includes(`<rect x="${90 + (k - 4) * 74}" y="${+(210 - p * 600).toFixed(1)}" width="54" height="${+(p * 600).toFixed(1)}"/>`), `그림 1-2 막대 k=${k}`); }
{ // 가장 긴 구간을 세는 함수와 가짜 동전
  const run = c.fn("longestRun"), fake = c.fn("fakeFlips"), r = S.rng(77); let win = 0, tie = 0, same = 0; const N = 4000;
  const q = run([0, 1, 1, 1, 0, 0]); c.ok(q.len === 3 && q.start === 1 && run([1]).len === 1 && run([1, 0, 0]).start === 1, "longestRun");
  for (let i = 0; i < N; i++) { const a = S.range(100, () => r.bern(0.5)), b = fake(r, 100, 0.6, 4), la = run(a).len, lb = run(b).len; if (la > lb) win++; if (la === lb) tie++; if (lb > 4) same++; }
  c.near(win / N, 0.97, 0.01, "더 긴 쪽이 진짜일 비율"); c.ok(same === 0, "가짜는 네 번까지만");
}
// 병원 문제
{ const s = 1 - S.binom.cdf(9, 15, 0.5), l = 1 - S.binom.cdf(27, 45, 0.5); c.has(`1년에 약 ${Math.round(365 * s)}일, 큰 병원에서는 약 ${Math.round(365 * l)}일`, "병원"); c.ok(21 + 21 + 53 === 95 && 10 > 15 * 0.6 && !(9 > 15 * 0.6) && !(27 > 45 * 0.6), "60% 초과 조건"); }
// 깔때기
c.has(`표준편차가 ${(se(50, 0.3) * 100).toFixed(1)}%p`, "50명"); c.has(`${(se(5000, 0.3) * 100).toFixed(2)}%p에 불과`, "5,000명");
c.near(0.3 - 1.96 * se(50, 0.3), 0.17, 0.005, "17%"); c.near(0.3 + 1.96 * se(50, 0.3), 0.43, 0.005, "43%");
c.has(`${((0.3 - 1.96 * se(5000, 0.3)) * 100).toFixed(1)}~${((0.3 + 1.96 * se(5000, 0.3)) * 100).toFixed(1)}% 사이`, "5,000명 범위");
{
  const sim = c.fn("storeSim"), med = (a) => S.median(a.map((s) => s.n)), outs = (a) => a.filter((s) => Math.abs(s.rate - 0.3) > 1.96 * se(s.n, 0.3));
  let o0 = 0, o6 = 0, big = 0; const N = 60;
  for (let k = 1; k <= N; k++) {
    const a = sim(0, k), m = med(a); c.ok(med(a.slice(0, 10)) < m * 0.85 && med(a.slice(-10)) < m * 0.85, `시드 ${k}: 양 끝에 작은 매장`); o0 += outs(a).length;
    const b = sim(0.06, k), ob = outs(b); o6 += ob.length; if (ob.some((s) => s.n > 1000)) big++;
  }
  c.near(o0 / N, 10, 1, "차이가 없을 때 범위를 벗어난 매장"); c.ok(o6 / N > 60 && big === N, "차이가 있으면 벗어난 매장이 많고 큰 매장도 있다");
}
// 퀴즈
c.near(se(2500), 0.004, 1e-4, "2,500명"); c.near(se(10000) / se(2500), 0.5, 1e-12, "네 배"); c.near(0.4 / Math.SQRT2, 0.28, 5e-3, "5,000명");
c.done();
