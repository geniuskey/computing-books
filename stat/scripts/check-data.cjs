/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("data");
const n0 = (v) => Math.round(v).toLocaleString("en-US"), pc = (v, d = 1) => (v * 100).toFixed(d) + "%";
const avg = (k, f) => S.mean(S.range(k, (i) => f(i + 1)));
// 한 행: 상품 6행, 주문 3건, 고객 2명
const rows = [[101, "가", 12000], [101, "가", 10000], [101, "가", 8000], [102, "나", 20000], [103, "가", 35000], [103, "가", 15000]];
const total = S.sum(rows.map((r) => r[2])), uniq = (k) => new Set(rows.map((r) => r[k])).size;
c.ok(total === 100000 && rows.length === 6 && uniq(0) === 3 && uniq(1) === 2, "표의 단위");
for (const d of [6, 3, 2]) c.has(`100,000 ÷ ${d} ${n0(total / d)}원`, `÷ ${d}`);
for (const r of rows) c.has(`${r[0]} ${r[1]}`, "주문 표"), c.has(n0(r[2]), "상품 금액");
{ const by = {}; rows.forEach((r) => { (by[r[0]] = by[r[0]] || []).push(r[2]); }); const sums = Object.values(by).map(S.sum); c.ok(sums.join() === "30000,20000,50000", "주문 금액"); const joined = S.sum(Object.values(by).map((v) => S.sum(v) * v.length)); c.has(`주문 금액의 합계 ${n0(joined)}원`, "그림 2-4"); c.near(joined / total, 2.1, 1e-12, "2.1배"); }
// 별점
{ const A = [40, 0, 0, 0, 60], B = [0, 0, 70, 30, 0], m = (w, l) => S.weightedMean(l, w), L = [0, 50, 70, 85, 100];
  c.has(`책 A · 평균 ${m(A, [1, 2, 3, 4, 5])}점`, "A"); c.has(`책 B · 평균 ${m(B, [1, 2, 3, 4, 5])}점`, "B"); c.has(`A의 평균은 ${m(A, L)}점, B의 평균은 ${m(B, L)}점`, "간격을 바꾼 평균");
  // 그림 2-2: 높이 = 인원 × 2
  for (const [x, v] of [[60, 40], [316, 60], [568, 70], [632, 30]]) c.ok(c.html.includes(`<rect x="${x}" y="${200 - v * 2}" width="44" height="${v * 2}"/>`), `그림 2-2 막대 ${v}`); }
// 측정
c.near(S.mean([70.1, 70.0, 70.1, 69.9, 70.0]), 70, 0.05, "체중계");
{ const shots = c.fn("targetShots"), err = c.fn("targetError");
  for (const [b, s, n] of [[0, 0, 5], [2.5, 0.8, 40], [5, 2, 200]]) { const e = err(shots(n, b, s, 1)); c.near(e.bias ** 2 + e.spread ** 2, e.total ** 2, 1e-9, "전체 오차의 분해"); }
  c.ok(avg(200, (i) => err(shots(200, 0, 2, i)).bias) < avg(200, (i) => err(shots(5, 0, 2, i)).bias) / 4, "흩어짐은 평균으로 줄어든다");
  for (let i = 1; i <= 40; i++) { c.near(err(shots(200, 3, 0.3, i)).bias, 3, 0.1, "편향은 남는다"); c.ok(err(shots(200, 0, 2, i)).bias < 0.6, "편향이 없으면 중심으로"); } }
// 그림 2-3의 긴 표는 넓은 표와 값이 같다
{ const wide = { 신규: [120, 135, 150], 기존: [300, 310, 305] }; c.has("신규 120 135 150", "넓은 표"); c.has("기존 300 310 305", "넓은 표"); c.has(Object.entries(wide).flatMap(([k, v]) => v.map((x, i) => `${k} ${i + 1}월 ${x}`)).join(" "), "긴 표"); }
// 조인: 실제 조인을 곱셈으로 다시 계산한다
{
  const join = c.fn("joinSim", ["hashJoin"]), J = c.fn("hashJoin"), L = [{ id: 1, amount: 10 }, { id: 2, amount: 20 }], R = [{ id: 1, q: 1 }, { id: 1, q: 2 }];
  c.ok(J(L, R, true).length === 2 && J(L, R, false).length === 3 && S.sum(J(L, R, false).map((v) => v.amount)) === 40, "hashJoin");
  for (let i = 1; i <= 25; i++) { // 해볼 것
    const a = join(1000, 3, 0.4, false, i); c.ok(a.agg.sum === a.truth && a.agg.rows === 1000, "집계한 뒤 조인"); c.near(a.items.sum / a.truth, 3, 0.3, "상품 세 개 → 세 배"); c.near(a.items.rows / 1000, 3, 0.2, "행 수");
    const d = join(1000, 2, 0.4, true, i); c.ok(d.items.sum / d.truth > (d.items.rows / 1000) * 1.1, "비싼 주문이 더 부푼다");
    const b = join(1000, 2, 0.4, false, i); c.near(b.inner.sum / b.truth, 1.04, 0.23, "우연히 비슷한 INNER JOIN"); c.ok(b.left.sum > b.items.sum, "쿠폰까지 조인하면 더 부푼다");
  }
  { const q = S.range(80, (i) => { const v = join(1000, 2, 0.4, false, i + 1); return v.inner.sum / v.truth; }); c.near(S.mean(q), 2 * 0.4 * 1.3, 0.03, "INNER JOIN의 기댓값"); c.ok(q.filter((v) => v >= 0.9 && v <= 1.2).length / q.length > 0.9, "대부분 0.9~1.2배"); }
  const z = join(1000, 1, 0, false, 1); c.ok(z.inner.sum === 0 && z.items.sum === z.truth && z.left.sum === z.truth, "극단값");
}
// 결측: 본문 예와 시뮬레이터
c.has(`(40 × 4 + 80 × 10) ÷ 120 = ${(40 * 4 + 80 * 10) / 120}시간`, "답한 사람의 평균"); c.ok((100 * 4 + 100 * 10) / 200 === 7, "나이대별로 채운 평균");
{
  const gen = c.fn("missingData"), imp = c.fn("imputeAll"), N = 24;
  const stat = (x, y) => [S.mean(y), S.sd(y), S.corr(x, y)];
  const runAll = (kind, rho) => S.range(N, (i) => { const d = gen(600, kind, 0.4, rho, i + 1), o = imp(d, i + 501, 20), mi = o.draws.map((y) => stat(d.x, y)); return { full: stat(d.x, d.y), del: stat(o.xo, o.yo), mean: stat(d.x, o.mean), reg: stat(d.x, o.reg), mi: [0, 1, 2].map((j) => S.mean(mi.map((v) => v[j]))), rate: S.mean(d.miss.map(Number)) }; });
  const mcar = runAll("mcar", 0.6), mar = runAll("mar", 0.6), mnar = runAll("mnar", 0.6), mar0 = runAll("mar", 0), gap = (R, m, j) => S.mean(R.map((o) => o[m][j] - o.full[j]));
  [mcar, mar, mnar].forEach((R) => c.near(S.mean(R.map((o) => o.rate)), 0.4, 0.015, "결측률"));
  [...mcar, ...mar, ...mnar].forEach((o) => { c.near(o.mean[0], o.del[0], 1e-9, "평균 대치 = 삭제"); c.ok(o.mean[1] < o.del[1] && o.mean[2] < o.del[2] && o.reg[1] < o.mi[1] && o.reg[2] > o.mi[2], "흩어짐과 상관"); });
  ["del", "reg", "mi"].forEach((m) => c.near(gap(mcar, m, 0), 0, 0.05, "MCAR " + m));
  c.ok(mar.every((o) => o.del[0] - o.full[0] > 0.4), "MAR: 삭제는 높게 치우친다"); ["reg", "mi"].forEach((m) => c.near(gap(mar, m, 0), 0, 0.07, "MAR " + m));
  c.near(gap(mar, "mi", 1), 0, 0.06, "MAR 다중 대치의 표준편차"); c.near(gap(mar, "mi", 2), 0, 0.03, "MAR 다중 대치의 상관");
  c.ok(mnar.every((o) => ["del", "mean", "reg", "mi"].every((m) => o[m][0] - o.full[0] > 0.4)), "MNAR: 네 방법 모두 높다");
  c.near(gap(mar0, "del", 0), 0, 0.06, "상관이 0이면 삭제해도 거의 치우치지 않는다");
  const big = gen(40000, "mcar", 0.4, 0.6, 5); c.near(S.mean(big.y), 10, 0.04, "이론 평균"); c.near(S.sd(big.y), 2.5, 0.03, "이론 표준편차"); c.near(S.corr(big.x, big.y), 0.6, 0.01, "상관");
}
// 이상치 규칙: 정확한 비율
const inv = S.norm.inv, F = S.norm.cdf;
c.near(inv(0.75), 0.6745, 5e-5, "0.6745"); c.has(`최대 ${(9 / Math.sqrt(10)).toFixed(2)}라서`, "z점수의 최댓값"); { const x = [0, 0, 0, 0, 0, 0, 0, 0, 0, 1]; c.near((1 - S.mean(x)) / S.sd(x), 9 / Math.sqrt(10), 1e-12, "실제 자료로 확인"); }
c.has(`IQR 규칙에는 약 ${pc(2 * S.norm.sf(4 * inv(0.75)), 2)}, MAD 규칙에는 약 ${pc(2 * S.norm.sf(3.5), 2)}`, "정규분포");
const sg = Math.sqrt(2 * Math.log(28 / 22)), Q = (p) => Math.exp(sg * inv(p)), G = (v) => (v <= 0 ? 0 : F(Math.log(v) / sg));
const wI = 1.5 * (Q(0.75) - Q(0.25)), fI = 1 - G(Q(0.75) + wI) + G(Q(0.25) - wI);
let a = 0, b = 5; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (G(1 + m) - G(1 - m) < 0.5) a = m; else b = m; }
const wM = (3.5 * a) / inv(0.75), fM = 1 - G(1 + wM) + G(1 - wM);
c.has(`IQR 규칙에 ${pc(fI)}, MAD 규칙에 ${pc(fM)}가 걸린다`, "로그정규"); c.near(5000 * fI, 270, 5, "약 270건");
{
  const gen = c.fn("orderAmounts"), lim = c.fn("outlierLimits");
  const run = (s, e, rule, log, seed) => { const d = gen(5000, s, e, seed), t = log ? d.x.map(Math.log) : d.x, L = lim(t, rule), f = t.map((v) => v < L.lo || v > L.hi), cnt = (err) => f.filter((v, i) => v && d.err[i] === err).length, ne = d.err.filter(Boolean).length; return { fp: cnt(false) / (5000 - ne), hit: ne ? cnt(true) / ne : 0, prec: cnt(true) / Math.max(1, cnt(true) + cnt(false)) }; };
  c.near(avg(10, (i) => run(0.1, 0, "iqr", false, i).fp), 0.009, 0.002, "σ 0.1"); c.near(avg(10, (i) => run(1.2, 0, "iqr", false, i).fp), 0.091, 0.005, "σ 1.2");
  for (let i = 1; i <= 12; i++) {
    const raw = run(0.7, 0.02, "iqr", false, i), lg = run(0.7, 0.02, "iqr", true, i), z = run(0.7, 0.05, "z", false, i);
    c.ok(raw.hit > 0.85 && raw.prec < 1 / 3, `시드 ${i}: 대부분 찾지만 1/3 미만 (${raw.hit}, ${raw.prec})`);
    c.ok(lg.fp < raw.fp / 3 && lg.prec > raw.prec * 2 && lg.hit < raw.hit, `시드 ${i}: 로그로 바꾼 규칙 (${lg.prec}, ${raw.prec})`);
    c.ok(z.hit < 0.6, `시드 ${i}: z점수 규칙은 오류에 가려진다 (${z.hit})`);
  }
}
// 행 수 기록
{ const start = 12480, drop = [112, 65, 403]; let left = start; c.has(n0(start), "원본"); drop.forEach((d) => { left -= d; c.has(`${d} ${n0(left)}`, "행 수 기록"); }); c.ok(left === 11900, "11,900건"); c.has("주문이 11,900건이었는데 왜 원본에는 12,480건", "장면"); }
c.done();
