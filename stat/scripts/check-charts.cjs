/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("charts");
const f1 = (v) => (+v.toFixed(1)).toString(), n0 = (v) => Math.round(v).toLocaleString("en-US");
// 앤스컴(1973)의 네 자료: 본문 표와 그림의 점, 요약값
const X = [10, 8, 13, 9, 11, 14, 6, 4, 12, 7, 5], X4 = [8, 8, 8, 8, 8, 8, 8, 19, 8, 8, 8];
const Y = [[8.04, 6.95, 7.58, 8.81, 8.33, 9.96, 7.24, 4.26, 10.84, 4.82, 5.68], [9.14, 8.14, 8.74, 8.77, 9.26, 8.1, 6.13, 3.1, 9.13, 7.26, 4.74], [7.46, 6.77, 12.74, 7.11, 7.81, 8.84, 6.08, 5.39, 8.15, 6.42, 5.73], [6.58, 5.76, 7.71, 8.84, 8.47, 7.04, 5.25, 12.5, 5.56, 7.91, 6.89]];
X.forEach((x, i) => c.has(`${x} ${Y[0][i].toFixed(2)} ${Y[1][i].toFixed(2)} ${Y[2][i].toFixed(2)} ${X4[i]} ${Y[3][i].toFixed(2)}`.replace(/ /g, " "), `앤스컴 ${i + 1}행`));
Y.forEach((y, k) => {
  const x = k === 3 ? X4 : X, l = S.line(x, y);
  c.near(S.mean(x), 9, 1e-12, "x 평균"); c.near(S.variance(x), 11, 1e-12, "x 분산"); c.near(S.mean(y), 7.5, 1.1e-3, "y 평균"); c.ok(["4.12", "4.13"].includes(S.variance(y).toFixed(2)), "y 분산"); c.ok(["0.816", "0.817"].includes(S.corr(x, y).toFixed(3)), "상관"); c.near(l.a, 3, 3e-3, "절편"); c.near(l.b, 0.5, 5e-4, "기울기");
  x.forEach((v, i) => c.ok(c.html.includes(`cx="${f1(40 + k * 192 + (v - 3) * 10)}" cy="${f1(230 - (y[i] - 2) * 15)}"`), `그림 4-1 ${k + 1}번 자료의 점 ${i + 1}`));
});
c.ok(S.variance(X4.filter((v) => v !== 19)) === 0, "④에서 점 하나를 빼면 x가 모두 같다");
// 히스토그램과 밀도 추정
{
  const data = c.fn("histData"), bins = c.fn("histBins"), sil = c.fn("silverman"), N = 30;
  const peaks = (h) => { const v = [0, ...h, 0]; let m = 0; for (let i = 1; i < v.length - 1; i++) if (v[i] > v[i - 1]) { let j = i; while (v[j + 1] === v[i]) j++; if (v[j + 1] < v[i]) m++; } return m; };
  const R = { time: [0, 24], age: [10, 80], amount: [0, 120000] }, grid = S.linspace(0, 24, 121); let one = 0, two = 0;
  for (const k of Object.keys(R)) for (const w of [1, 3, 24]) for (const s of [0, 0.3, 0.9]) { const x = data(k, 2), u = { time: 0.25, age: 0.5, amount: 1000 }[k], b = bins(x, ...R[k], w * u, s); c.ok(S.sum(b.map((v) => v[2])) === x.length && b[b.length - 1][1] >= R[k][1] - 1e-6, "빠지는 값이 없다"); }
  for (let i = 1; i <= N; i++) {
    const x = data("time", i), h = (s) => peaks(bins(x, 0, 24, 5, s).map((b) => b[2])), kd = (m) => peaks(S.kde(x, grid, sil(x) * m).map((v) => v[1]));
    if (h(0.3) === 1) one++; if (h(0.7) === 2) two++;
    c.ok(kd(3) === 1 && kd(1) === 2 && kd(0.2) >= 5, `시드 ${i}: 대역폭과 봉우리`);
    c.near(S.kde(x, [13], sil(x))[0][1], S.kde(x, [13])[0][1], 1e-12, "실버만 규칙");
    const age = data("age", i), a = bins(age, 10, 80, 1.5, 0), mid = a.filter((b) => b[0] >= 28 && b[1] <= 52), share = (g) => S.mean(g.map((b) => b[2]));
    const double = mid.filter((b) => S.range(100, (q) => q).filter((q) => q >= b[0] - 1e-9 && q < b[1] - 1e-9).length === 2), single = mid.filter((b) => !double.includes(b));
    c.ok(share(double) > 1.5 * share(single), `시드 ${i}: 정수 자료의 톱니`);
    const am = data("amount", i), below = (m) => S.mean(am.map((v) => S.norm.cdf(-v / (sil(am) * m)))); c.ok(below(3) > 0.05 && below(3) > 4 * below(1) && Math.min(...am) > 0, "0보다 작은 곳의 밀도");
  }
  c.ok(one === N && two >= N * 0.9, `5시간 폭의 시작점: 한 봉우리 ${one}/${N}, 두 봉우리 ${two}/${N}`);
  for (let k = 0; k * 3 < 70; k++) c.ok(S.range(3, (j) => 10 + k * 3 + j).length === 3, "3세 폭에는 정수가 세 개");
}
// 상자그림
{
  const box = c.fn("boxData"), near = (d) => d.filter((v) => Math.abs(v - 50) <= 3).length / d.length, acc = { 0: [], 1: [] };
  for (let i = 1; i <= 25; i++) for (const w of [0, 0.35, 1]) { const d = box(w, i), b = S.boxStats(d); c.ok(d.length === 401 && b.q1 === 40 && b.med === 50 && b.q3 === 60 && b.lo === 25 && b.hi === 75 && b.out.length === 0, `상자그림이 그대로다 w=${w}`); if (acc[w]) acc[w].push(near(d)); }
  const mostly = (a, lo, hi) => a.filter((v) => v >= lo && v <= hi).length / a.length >= 0.9; c.ok(mostly(acc[1], 0.02, 0.06), "두 봉우리: 2~6%"); c.ok(mostly(acc[0], 0.13, 0.19), "한 봉우리: 13~19%");
  // 섞기 전의 두 분포가 정말 사분위수를 공유하는지 정확한 누적분포로 확인한다
  const sd = 10 / S.norm.inv(0.75), bi = (x) => (S.norm.cdf(x, 40, 4) + S.norm.cdf(x, 60, 4)) / 2; c.near(S.norm.cdf(40, 50, sd), 0.25, 1e-9, "한 봉우리의 Q1"); c.near(bi(40), 0.25, 1e-6, "두 봉우리의 Q1"); c.near(bi(50), 0.5, 1e-9, "두 봉우리의 중앙값");
}
// 겹친 점
{ const v = c.fn("visitData"); for (let i = 1; i <= 15; i++) { const k = new Set(v(4000, i).map(String)).size; c.ok(k > 165 && k < 200, `서로 다른 위치 ${k}`); } }
// 그림 4-2: 막대 높이 7배, 원의 반지름 8√값
const enc = [23, 21, 20, 19, 17]; c.ok(S.sum(enc) === 100, "비중의 합"); "ABCDE".split("").forEach((l, i) => c.has(`${l} ${enc[i]}%`, "비중"));
enc.forEach((v, i) => { c.ok(c.html.includes(`<rect x="${40 + i * 42}" y="${f1(230 - v * 7)}" width="32" height="${f1(v * 7)}"/>`), "막대"); c.ok(c.html.includes(`r="${f1(8 * Math.sqrt(v))}"`), "원의 넓이"); });
{ let a = -Math.PI / 2; [2, 0, 4, 1, 3].forEach((k) => { const b = a + (2 * Math.PI * enc[k]) / 100; c.ok(c.html.includes(`L${f1(405 + 90 * Math.cos(a))} ${f1(145 + 90 * Math.sin(a))} A90 90 0 0 1 ${f1(405 + 90 * Math.cos(b))} ${f1(145 + 90 * Math.sin(b))}`), "원그래프 조각"); a = b; }); }
// 로그 축과 그림 4-3
{ const A = S.range(7, (i) => 1000 * 1.5 ** i), B = S.range(7, (i) => 10000 * 1.1 ** i); c.has(`A는 ${n0(A[6])}부, B는 ${n0(B[6])}부`, "6년 뒤"); c.has(`A가 ${n0(A[6] - A[5])}부로 B의 ${n0(B[6] - B[5])}부보다`, "마지막 1년");
  for (const d of [A, B]) for (const i of [0, 3, 6]) { const px = 80 + i * 48; c.ok(c.html.includes(`${f1(px)},${f1(240 - d[i] * 0.01)}`), "선형 축"); c.ok(c.html.includes(`${f1(px + 400)},${f1(240 - (Math.log10(d[i]) - 3) * 100)}`), "로그 축"); } }
// 잘린 축
{ const lf = c.fn("lieFactor"); c.near(lf(82, 85, 80), 41, 1e-9, "거짓말 계수"); c.has("계수는 41이다", "계수"); c.near((85 - 80) / (82 - 80), 2.5, 1e-12, "2.5배"); c.near(85 / 82, 1.04, 5e-3, "1.04배"); c.has(`실제로는 ${((85 / 82 - 1) * 100).toFixed(1)}% 높은데`, "실제 차이"); c.near(lf(82, 85, 0), 1, 1e-12, "0에서 시작"); c.ok(lf(82, 82, 80) === null, "같은 값"); c.near(lf(90, 84, 40), 90 / 50, 1e-9, "공식과 일치"); }
// 이중축
{
  const two = c.fn("twoSeries"), range = c.fn("dualRange"), diff = (x) => x.slice(1).map((v, i) => v - x[i]), D = [];
  for (let i = 1; i <= 200; i++) { const d = two(i), [lo, hi] = range(d, 90, 160); c.ok(S.corr(d.a, d.b) > 0.8, "수준의 상관"); c.ok(lo >= 30 && lo <= 39 && hi >= 53 && hi <= 60 && lo < hi, `슬라이더 범위 ${lo}, ${hi}`); D.push(S.corr(diff(d.a), diff(d.b))); const mapped = d.b.map((v) => 90 + (70 * (v - lo)) / (hi - lo)); c.near(S.mean(mapped), S.mean(d.a), 1e-6, "겹치게 맞춤"); c.near(S.corr(d.a, mapped), S.corr(d.a, d.b), 1e-9, "축은 상관을 바꾸지 않는다"); }
  c.near(S.mean(D), 0, 0.06, "변화량의 상관");
}
// 넓이와 누적(그림 4-4)
{ const M = [100, 95, 88, 80, 71, 60]; let s = 0; const C = M.map((v) => (s += v)); c.ok(C[5] === 494 && C[0] === 100 && M.every((v, i) => !i || v < M[i - 1]), "누적"); c.has("100건에서 494건으로", "누적 표기"); c.near((60 / 30) ** 2, 4, 1e-12, "지름 두 배"); c.ok(c.html.includes(`r="${f1(30 * Math.SQRT2)}"`), "넓이 두 배");
  M.forEach((v, i) => { c.ok(c.html.includes(`<rect x="${418 + i * 26}" y="${f1(220 - v * 1.4)}" width="20"`), "월 막대"); c.ok(c.html.includes(`<rect x="${618 + i * 26}" y="${f1(220 - C[i] * 0.28)}" width="20"`), "누적 막대"); }); }
// 기간 고르기
{
  const gen = c.fn("flatSeries"), slopes = c.fn("windowSlopes");
  const y0 = gen(4), w = slopes(y0, 12); c.ok(w.length === 49, "12개월을 고르는 49가지"); c.has("방법은 49가지", "49가지"); [0, 20, 48].forEach((k) => c.near(w[k], S.line(S.range(12), y0.slice(k, k + 12)).b, 1e-9, "기울기 공식"));
  for (let i = 1; i <= 100; i++) { const y = gen(i), q = slopes(y, 12), full = Math.abs(slopes(y, 60)[0]), up = Math.max(...q), dn = Math.min(...q); c.ok(up > 0.3 && dn < -0.3 && up > 2 * full && -dn > 2 * full, `시드 ${i}: 오르는 기간과 내리는 기간`); c.ok(Math.max(...slopes(y, 48).map(Math.abs)) < Math.max(up, -dn) / 2, "48개월에서는 작다"); }
  const all = S.range(60, (i) => gen(i + 500)), m = all.flat(); c.near(S.mean(m), 100, 0.4, "평균 100"); c.near(S.sd(m), 3, 0.2, "표준편차"); c.near(S.corr(all.flatMap((v) => v.slice(0, -1)), all.flatMap((v) => v.slice(1))), 0.6, 0.04, "자기상관 0.6");
}
// 오차막대(그림 4-5): x = 180 + (점수 − 35) × 18
{ const t = S.t.inv(0.975, 24), se = 10 / Math.sqrt(25); c.has(`±${se.toFixed(1)}점`, "SE"); c.has(`±${(t * se).toFixed(1)}점`, "CI"); for (const m of [10, se, t * se]) c.ok(c.html.includes(`M${f1(180 + (15 - m) * 18)} `) && c.html.includes(`H${f1(180 + (15 + m) * 18)} `), "그림 4-5"); 
  // 구간이 겹쳐도 차이의 구간은 0을 벗어날 수 있다
  const d = 3 * se; c.ok(d < 2 * t * se && d > S.t.inv(0.975, 48) * Math.SQRT2 * se, "겹친 두 신뢰구간과 차이의 신뢰구간"); }
// 퀴즈
c.ok((72 - 60) / (64 - 60) === 3 && 72 / 64 === 1.125, "잘린 축 퀴즈"); c.near(Math.log(200 / 100), Math.log(400 / 200), 1e-12, "로그 축 퀴즈");
c.done();
