/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("probability");
const pc = (v, d = 1) => (v * 100).toFixed(d) + "%", n0 = (v) => Math.round(v).toLocaleString("en-US"), f1 = (v) => (+v.toFixed(1)).toString();
// 회원 1,000명의 표
const T = [[60, 240], [42, 658]], N = S.sum(T.flat()), A = S.sum(T[0]), B = T[0][0] + T[1][0];
c.ok(N === 1000 && A === 300 && B === 102, "합계"); for (const r of T) c.has(`${r[0]} ${r[1]} ${S.sum(r)}`, "표"); c.has(`${B} ${N - B} 1,000`, "합계 행");
c.has(`1 − 0.102 = ${pc(1 - B / N)}`, "여사건"); c.has(`60/1,000 = ${pc(60 / N)}`, "곱사건"); c.has(`30% + 10.2% − 6% = ${pc((A + B - 60) / N)}`, "합사건"); c.near((A + B - 60) / N, (60 + 240 + 42) / N, 1e-12, "직접 센 합사건");
c.has(`60 ÷ 300 = ${60 / A * 100}%`, "P(B|A)"); c.has(`60 ÷ 102 = ${pc(60 / B)}`, "P(A|B)"); c.has("42/700 = 6%", "쿠폰 없음"); c.near(42 / 700, 0.06, 1e-12, "6%"); c.has(`0.3 × 0.102 = ${pc(0.3 * 0.102, 2)}`, "독립일 때");
c.ok(c.html.includes(`width="${f1((300 * 60) / 102)}" height="70"`) && c.html.includes(`width="${f1((300 * 42) / 102)}" height="70"`) && c.html.includes('width="60" height="70"'), "그림 5-1");
{ const m = c.fn("mosaic"); const v = m(0.3, 0.2, 0.06); c.near(v.b, 0.102, 1e-12, "P(B)"); c.near(v.ab, 60 / 102, 1e-12, "P(A|B)"); c.near(m(0.37, 0.2, 0.2).ab, 0.37, 1e-12, "독립이면 그대로"); c.ok(m(0.3, 0, 0).ab === null, "P(B) = 0"); c.ok(m(0.8, 0.2, 0.06).ab > 0.9 && m(0.05, 0.2, 0.06).ab < 0.2, "P(A)에 따라 달라진다"); }
// 큰 수의 법칙
c.has(`비율은 ${pc(510 / 1010)}가 된다`, "희석"); c.ok(Math.sqrt(100) / 2 === 5 && Math.sqrt(10000) / 2 === 50, "개수의 표준편차"); c.near(0.5 / Math.sqrt(100), 0.05, 1e-12, "5%p"); c.near(0.5 / Math.sqrt(10000), 0.005, 1e-12, "0.5%p");
{ const path = c.fn("trialPaths"); for (const p of [0.5, 0.04]) { const D = [], R = []; for (const n of [100, 10000]) { const last = S.range(12, (i) => path(p, n, 12, i + 1).map((a) => a[a.length - 1])).flat(); c.ok(last.every(([m, k]) => m === n && k >= 0 && k <= n), "마지막 점"); D.push(S.mean(last.map(([, k]) => Math.abs(k - n * p)))); R.push(S.sd(last.map(([, k]) => k / n))); c.near(S.sd(last.map(([, k]) => k)) / Math.sqrt(n * p * (1 - p)), 1, 0.17, "개수의 표준편차"); } c.ok(D[1] > 5 * D[0] && R[1] < R[0] / 5, "비율은 모이고 개수의 차이는 커진다"); }
  for (let s = 1; s <= 30; s++) { const gap = (n) => S.mean(path(0.5, n, 12, s).map((a) => Math.abs(a[a.length - 1][1] - n / 2))); c.ok(gap(10000) > 2 * gap(100), `시드 ${s}: 100번과 10,000번`); } }
// 검사의 오류와 샐리 클라크 재판
c.near(1 / (1 + 999999 / 1e5), 1 / 11, 1e-4, "약 1/11"); c.near(1 / 11, 0.09, 1.5e-3, "약 9%"); c.near(8543 ** 2, 7.3e7, 3e4, "약 7,300만분의 1");
// 기저율
const pred = c.fn("predictive"), V = pred(0.001, 0.99, 0.99);
c.has(`실제 환자일 확률은? ${pc(V.ppv)}`, "PPV"); c.has(`병이 없을 확률은? ${pc(V.npv, 3)}`, "NPV");
{ const tp = 10 * 0.99, fp = 9990 * 0.01; c.near(tp, 9.9, 1e-9, "진짜 양성"); c.has(`양성 ${fp.toFixed(1)}명`, "거짓 양성"); c.has(`음성 ${(9990 * 0.99).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}명`, "진짜 음성"); c.has(`양성예측도 = 9.9 ÷ ${(tp + fp).toFixed(1)} = ${pc(tp / (tp + fp))}`, "그림 5-2"); c.near(tp / (tp + fp), V.ppv, 1e-12, "두 계산이 같다"); }
for (const p of [0.1, 0.01, 0.001, 0.0001]) { const v = pred(p, 0.99, 0.99).ppv; c.has(`${n0(v * 100)}명 ${pc(v)}`, `유병률 ${p}`); c.near(p * 0.99 + (1 - p) * 0.99, 0.99, 1e-12, "정확도는 유병률과 관계없이 99%"); }
c.has(`9.0%에서 ${pc(pred(0.001, 1, 0.99).ppv)}로`, "민감도 100%"); c.has(`양성예측도가 ${pc(pred(0.001, 0.99, 0.999).ppv)}가 된다`, "특이도 99.9%"); c.near(9990 * 0.001, 10, 0.05, "거짓 양성 약 10명");
{ const sim = c.fn("screenPeople"); let tp = 0, pos = 0, low = 1, high = 0;
  for (let i = 1; i <= 300; i++) { const g = sim(10000, 0.001, 0.99, 0.99, i); c.ok(g.tp + g.fn + g.fp + g.tn === 10000 && Math.min(g.tp, g.fn, g.fp, g.tn) >= 0, "10,000명"); c.ok(g.fp > 2 * g.tp, "대부분 거짓 양성"); tp += g.tp; pos += g.tp + g.fp; const r = g.tp / (g.tp + g.fp); low = Math.min(low, r); high = Math.max(high, r); }
  c.near(tp / pos, V.ppv, 0.006, "모의실험의 PPV"); c.ok(low < 0.05 && high > 0.14, "다시 뽑을 때마다 크게 흔들린다"); const z = sim(10000, 0.0001, 1, 1, 1); c.ok(z.fp === 0 && z.fn === 0, "완벽한 검사"); }
// 부정 거래
{ const tp = 20 * 0.9, fp = 9980 * 0.02; c.ok(tp === 18, "18건"); c.near(fp, 200, 0.5, "약 200건"); c.has(`약 ${pc(tp / (tp + fp))}다`, "정밀도"); c.has(`약 ${Math.round(tp + fp)}건만`, "확인할 거래"); c.has(`정확도는 약 ${pc((tp + 9980 - fp) / 10000)}`, "정확도"); c.has(`정확도는 ${pc(9980 / 10000)}로`, "모두 정상"); }
// 베이즈 정리: 식, 오즈, 결과의 되풀이
{
  const post = c.fn("posterior"), P1 = (0.99 * 0.001) / (0.99 * 0.001 + 0.01 * 0.999);
  c.near(P1, 0.09, 5e-4, "베이즈 식"); c.near(0.99 / 0.01, 99, 1e-9, "양성의 가능도비"); c.has("오즈 9,801 : 999", "오즈"); c.ok(99 * 99 === 9801, "99²"); c.near(9801 / (9801 + 999), 0.9075, 1e-12, "두 번째 양성");
  const show = (v) => pc(v, 2);
  c.near(post(0.001, 0.99, 0.99, [1], 0), P1, 1e-12, "한 번"); c.ok(show(post(0.001, 0.99, 0.99, [1], 0)) === "9.02%" && show(post(0.001, 0.99, 0.99, [1, 1], 0)) === "90.75%", "화면에 표시되는 값");
  c.has("9.02% 90.75%", "그림 5-3"); c.has("# 9.02%, 90.75%", "코드의 출력"); c.has(`확률은 ${show(post(0.001, 0.99, 0.99, [1, 1], 0))}지만, ρ가 0.5이면 ${show(post(0.001, 0.99, 0.99, [1, 1], 0.5))}에`, "의존하는 검사");
  for (const q of [[], [1], [0]]) c.near(post(0.1, 0.9, 0.8, q, 0.7), post(0.1, 0.9, 0.8, q, 0), 1e-12, "첫 검사까지는 같다");
  for (const s of [0.5, 0.99]) for (const k of [0.5, 0.995]) for (const r of [0, 0.9]) for (const p of [0.0005, 0.8]) { const v = post(p, s, k, [1, 0, 1, 0, 0, 1, 1, 0], r); c.ok(v > 0 && v < 1, "극단값"); }
  // 되풀이 모형을 직접 모의실험해 확인한다
  const r = S.rng(31), hit = [0, 0]; for (let i = 0; i < 400000; i++) { const sick = r() < 0.1, pos = sick ? 0.9 : 0.2, t = () => r() < pos, a = t(), b = r() < 0.5 ? a : t(); if (a && !b) hit[+sick]++; } c.near(hit[1] / (hit[0] + hit[1]), post(0.1, 0.9, 0.8, [1, 0], 0.5), 0.012, "+ − 순서의 모의실험");
}
// 기댓값과 분산
{
  const die = [1, 2, 3, 4, 5, 6], v = S.variance(die, 0), sum = die.flatMap((a) => die.map((b) => a + b)), dbl = die.map((a) => 2 * a);
  c.ok(S.mean(die) === 3.5 && S.mean(sum) === 7 && S.mean(dbl) === 7, "기댓값"); c.near(v, 35 / 12, 1e-12, "35/12"); c.has(`분산이 ${S.variance(sum, 0).toFixed(2)}이고, 하나를 두 배로 한 값은 ${S.variance(dbl, 0).toFixed(2)}`, "분산"); c.near(S.variance(dbl, 0), 2 * v + 2 * v, 1e-12, "공분산을 더한 분산");
  for (let k = 2; k <= 12; k++) { const p = sum.filter((q) => q === k).length / 36; c.ok(c.html.includes(`<rect x="${58 + (k - 2) * 31}" y="${f1(220 - p * 840)}" width="24" height="${f1(p * 840)}"/>`), `그림 5-4 합 ${k}`); if (k % 2 === 0) c.ok(c.html.includes(`<rect x="${443 + (k - 2) * 31}" y="80" width="24" height="140"/>`), `그림 5-4 두 배 ${k}`); }
  const perms = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => perms(a.filter((_, j) => j !== i)).map((q) => [x, ...q]))); for (let n = 1; n <= 6; n++) c.near(S.mean(perms(S.range(n)).map((q) => q.filter((x, i) => x === i).length)), 1, 1e-12, `이름 뽑기 ${n}명(전수 계산)`);
  c.near((1.5 + 0.6) / 2, 1.05, 1e-12, "한 번의 기댓값"); c.has(`≈ ${(1.05 ** 20).toFixed(2)}배`, "20번 기댓값"); c.has(`≈ ${((1.5 * 0.6) ** 10).toFixed(2)}배`, "중앙값");
  let loss = 0, ev = 0; for (let k = 0; k <= 20; k++) { const m = 1.5 ** k * 0.6 ** (20 - k), q = S.binom.pmf(k, 20, 0.5); ev += m * q; if (m < 1) loss += q; } c.near(ev, 1.05 ** 20, 1e-9, "전수 계산"); c.has(`줄어들 확률 ${pc(loss)}`, "손해 볼 확률"); c.ok(1.5 ** 12 * 0.6 ** 8 > 1 && 1.5 ** 11 * 0.6 ** 9 < 1, "12번 이상");
}
// 드문 사건과 생일
{
  const once = c.fn("atLeastOnce"), bday = c.fn("birthdayProb"), rare = c.fn("rareSim"), bs = c.fn("birthdaySim");
  c.has(`이면 약 ${pc(once(0.001, 1000))}다`, "1,000번"); c.near(once(0.001, 1000), 1 - 0.999 ** 1000, 1e-12, "식"); c.has(`0.999를 1,000번 곱한 약 ${pc(0.999 ** 1000)}`, "한 번도 없음"); c.has(`확률은 약 ${pc(once(0.01, 100))}다`, "1%와 100번"); c.has(`아니라 ${pc(once(0.05, 20))}다`, "20개 지표"); c.has(`0.99²⁰⁰ ≈ ${pc(0.99 ** 200)}`, "퀴즈"); c.has(`약 ${pc(once(0.01, 200))}다`, "퀴즈");
  for (const k of [10, 23, 30, 57]) c.has(`${k}명 ${n0((k * (k - 1)) / 2)}개 ${pc(bday(k))}`, `생일 ${k}명`); c.ok(bday(22) < 0.5 && bday(23) > 0.5 && 365 - 22 === 343, "23명");
  for (let i = 1; i <= 5; i++) { c.near(rare(0.001, 1000, 1000, i), once(0.001, 1000), 0.05, "드문 사건 모의실험"); c.near(bs(23, 1000, i), bday(23), 0.055, "생일 모의실험"); } c.ok(once(0.0001, 1) > 0 && once(0.05, 10000) <= 1, "극단값");
}
// 나머지 퀴즈
{ const s = [1, 2, 3, 4, 5, 6], P = (f) => s.filter(f).length / 6, e = (x) => x % 2 === 0, l = (x) => x <= 4; c.near(P((x) => e(x) && l(x)), P(e) * P(l), 1e-12, "짝수와 4 이하는 독립"); c.near(9 / (9 + 99), 0.083, 5e-4, "불량품"); c.near((0.25 * 4) / (1 + 0.25 * 4), 0.5, 1e-12, "오즈 퀴즈"); }
c.done();
