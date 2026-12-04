/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 4장 이분 탐색: 본문 숫자와 장 안의 계산 함수를 다시 확인한다. */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("search");
const clog = (n) => Math.ceil(Math.log2(n + 1));

// 비교 횟수의 상한 ⌈log₂(n+1)⌉: AL.lowerBound로 n = 0..1500의 모든 위치를 돌려 최댓값이 정확히 이 값인지
for (let n = 0; n <= 1500; n++) {
  const a = AL.range(n, (i) => 2 * i + 2); let mx = 0;
  for (let x = 1; x <= 2 * n + 3; x++) mx = Math.max(mx, AL.lowerBound(a, x).steps.length);
  if (mx !== clog(n)) c.ok(false, `n = ${n}의 최악 비교 ${mx}`);
}
c.ok(true, "lower_bound 최악 비교 = ⌈log₂(n+1)⌉ (n ≤ 1500)");
c.eq([clog(30000), clog(1e6), clog(1e9)], [15, 20, 30], "30,000 · 100만 · 10억");
c.has("뒤의 방법은 15번 비교한다", "도입"); c.has("⌈log₂ 30,001⌉ = 15번, n = 100만이면 20번, n = 10억이면 30번", "본문");
c.ok(2 ** 20 === 1048576 && 2 ** 19 < 1000001, "2²⁰"); c.has("2²⁰ = 1,048,576", "예측 해설");

// 그림 4-1: 16칸에서 41 찾기
const bsTrace = c.fn("bsTrace");
{
  const a = [3, 8, 12, 15, 21, 24, 30, 33, 37, 41, 46, 52, 58, 63, 70, 77], ev = bsTrace(a, 41, "exact");
  const mids = ev.filter((e) => e.ln === 2).map((e) => e.mid), last = ev[ev.length - 1];
  c.eq(mids, [8, 12, 10, 9], "그림 4-1 mid"); c.eq(last.res, 9, "그림 4-1 결과"); c.eq(last.probes, 4, "네 번째 비교");
  for (const s of ["[0, 16) 16칸", "[9, 16) 7칸", "[9, 12) 3칸", "[9, 10) 1칸", "37 &lt; 41", "58 &gt; 41", "46 &gt; 41", "41 = 41 찾음"]) c.ok(c.html.includes(s), "그림 4-1 글자 " + s);
  c.has("16 → 7 → 3 → 1칸", "캡션");
}
// bsTrace를 정의대로 짠 선형 탐색과 AL.lowerBound로 검증
{
  const r = AL.rng(3);
  for (let t = 0; t < 3000; t++) {
    const n = r.int(14), a = AL.sorted(AL.range(n, () => r.int(8))), x = r.int(10) - 1;
    const lower = a.filter((v) => v < x).length, upper = a.filter((v) => v <= x).length;
    const L = bsTrace(a, x, "lower"), U = bsTrace(a, x, "upper"), E = bsTrace(a, x, "exact");
    if (L[L.length - 1].res !== lower || U[U.length - 1].res !== upper) c.ok(false, "bsTrace lower/upper " + a + " " + x);
    if (L[L.length - 1].probes !== AL.lowerBound(a, x).steps.length) c.ok(false, "bsTrace 비교 수");
    const e = E[E.length - 1].res; if (e === -1 ? a.includes(x) : a[e] !== x) c.ok(false, "bsTrace exact");
    if (E[E.length - 1].probes > clog(n)) c.ok(false, "정확히 찾기의 비교 수 상한");
  }
  c.ok(true, "bsTrace 3,000개 무작위 입력");
  const a = [2, 3, 3, 5, 8, 8, 8, 13, 21, 34];
  const L = bsTrace(a, 8, "lower"), U = bsTrace(a, 8, "upper");
  c.eq([L[L.length - 1].res, U[U.length - 1].res], [4, 7], "기본 배열 4와 7"); c.has("4와 7이 나오고, 7 − 4 = 3이 8의 개수다", "재생기 노트");
  c.eq(bsTrace([], 5, "lower").slice(-1)[0].res, 0, "빈 배열"); c.eq(bsTrace([1, 2], 50, "lower").slice(-1)[0].res, 2, "모두 작으면 n");
}
// 직접 해보기의 판정
{
  const judge = c.fn("judgeMid"), game = c.fn("guessGame"), step = c.fn("guessStep");
  for (let lo = 0; lo < 12; lo++) for (let hi = lo + 1; hi <= 14; hi++) {
    const worst = (p) => Math.max(p - lo, hi - p - 1), best = Math.min(...AL.range(hi - lo, (i) => worst(lo + i)));
    for (let p = lo - 1; p <= hi; p++) { const j = judge(lo, hi, p); if (p < lo || p >= hi) { if (j.ok || j.why !== "out") c.ok(false, "후보 밖"); } else if (j.ok !== (worst(p) === best) || j.best !== best) c.ok(false, `판정 ${lo} ${hi} ${p}`); }
    if (!judge(lo, hi, (lo + hi) >> 1).ok) c.ok(false, "이분 탐색의 mid는 항상 정답");
  }
  c.ok(true, "judgeMid = 최악 남은 칸을 최소로 하는 칸(전수)");
  // 판정이 정답인 칸만 고르면(가장 왼쪽·가장 오른쪽 가운데를 번갈아) 항상 보장 안에 끝난다
  for (const n of [7, 15, 31]) for (let s = 1; s <= 200; s++) {
    const g = game(n, s); let t = 0;
    if (g.a.length !== n || !AL.isSorted(g.a) || new Set(g.a).size !== n) c.ok(false, "문제 배열");
    while (!g.done) { const len = g.hi - g.lo, p = t % 2 ? g.lo + Math.floor(len / 2) : g.lo + Math.ceil(len / 2) - 1; if (!judge(g.lo, g.hi, p).ok) c.ok(false, "가운데 고르기"); step(g, p); t++; }
    if (g.open.size > clog(n) || (g.found >= 0) !== g.a.includes(g.x)) c.ok(false, `n = ${n} 시드 ${s}`);
  }
  c.ok(true, "가운데만 고르면 ⌈log₂(n+1)⌉ 안에 끝난다");
}
// 버그 사냥: 84가지
{
  const hunt = c.fn("bugHunt", ["variantRun", "patternCases"]), cases = c.fn("patternCases")(6);
  c.eq(cases.length, 84, "84가지"); c.eq(AL.sum(AL.range(7, (n) => ((n + 1) * (n + 2)) / 2)), 84, "(n+1)(n+2)/2의 합");
  const tally = (k) => { const t = { ok: 0, wrong: 0, loop: 0, range: 0 }; hunt(k, 6).forEach((x) => t[x.verdict]++); return t; };
  c.eq(tally("ok"), { ok: 84, wrong: 0, loop: 0, range: 0 }, "반열린"); c.eq(tally("closed"), { ok: 84, wrong: 0, loop: 0, range: 0 }, "닫힌");
  const mixed = tally("mixed"); c.ok(mixed.ok === 0, "구간 섞기 84가지 모두 실패"); c.has("‘구간 섞기’는 84가지 모두 실패한다", "노트");
  c.eq(tally("stuck"), { ok: 28, wrong: 0, loop: 56, range: 0 }, "lo ← mid: 56가지 무한 루프"); c.has("56가지에서 무한 루프", "예측 해설"); c.has("84 − 28 = 56", "예측 식");
  c.eq(tally("off").wrong, 6, "hi ← n − 1: 6가지"); c.has("84가지 중 6가지에서만 틀린다", "본문");
  c.ok(tally("le").wrong > 0 && tally("ovf").range > 0, "≤ 비교와 넘침도 실패를 찾는다");
  // 정답 판정의 독립 확인: 올바른 구현의 결과 = 선형 탐색
  cases.forEach((x) => { if (x.a.filter((v) => v < 2).length !== x.p) c.ok(false, "패턴 p"); });
  // 실제 큰 정수에서 넘침이 생기는 크기
  c.eq([2 ** 31 - 1, 2 ** 30], [2147483647, 1073741824], "2³¹ − 1과 2³⁰"); c.has("2,147,483,647", "본문");
}
// 그림 4-3
{
  const a = [1, 2, 2, 2, 3, 5, 5, 8], lb = (x) => AL.lowerBound(a, x).idx, ub = (x) => AL.lowerBound(a, x, true).idx;
  c.eq([lb(2), ub(2), lb(4), ub(4), lb(9)], [1, 4, 5, 5, 8], "그림 4-3");
  for (const s of ["lower = 1", "upper = 4", "4 − 1 = 3개", "lower = upper = 5", "lower = 8 = n"]) c.ok(c.html.includes(s), "그림 4-3 " + s);
  c.has("2는 경계 1과 4 사이에 3개 있다", "캡션");
  c.eq(2 * clog(200000), 36, "주문 200,000건에 비교 36번"); c.has("비교 36번 이하로 답한다", "본문");
}
// 구간 개수 세기
{
  const cnt = c.fn("countRange"), ot = c.fn("orderTimes");
  for (let s = 1; s <= 30; s++) { const a = ot(80, s); if (a.length !== 80 || !AL.isSorted(a) || a.some((m) => m < 0 || m > 179)) c.ok(false, "주문 시각");
    for (let t = 0; t < 40; t++) { const L = (s * 37 + t * 11) % 181, R = (s * 13 + t * 29) % 181, r = cnt(a, L, R); if (r.count !== a.filter((m) => m >= L && m <= R).length || r.probes > 2 * clog(80)) c.ok(false, "countRange"); } }
  c.ok(true, "countRange = 직접 센 값");
}
// 배달 기사 배정
{
  const need = c.fn("ridersNeeded"), mm = c.fn("minMaxLoad", ["ridersNeeded"]), split = c.fn("splitGreedy");
  const A = [7, 2, 5, 10, 8, 3, 6, 4, 9, 1], r = mm(A, 3);
  c.eq(r.best, 21, "k = 3 답 21"); c.eq(r.steps.map((s) => s.mid), [32, 21, 15, 18, 20], "물은 T"); c.has("32, 21, 15, 18, 20을 물어 5번 만에 21을 얻는다", "본문");
  c.eq([need(A, 20), need(A, 21)], [4, 3], "T = 20, 21"); c.has("T = 20에는 4명이 필요하다", "캡션");
  c.eq(split(A, 21), [[7, 2, 5], [10, 8, 3], [6, 4, 9, 1]], "묶음"); c.has("(7, 2, 5) = 14분, (10, 8, 3) = 21분, (6, 4, 9, 1) = 20분", "본문");
  c.eq([Math.max(...A), AL.sum(A), Math.ceil(Math.log2(55 - 10 + 1))], [10, 55, 6], "범위와 상한"); c.has("⌈log₂ 46⌉ = 6번", "본문"); c.eq(AL.binom(9, 2), 36, "나누는 방법"); c.has("C(9, 2) = 36가지", "본문");
  // 그림 4-4의 막대 높이
  const fig = [10, 14, 17, 20, 21].map((T) => need(A, T)); c.eq(fig, [7, 5, 4, 4, 3], "그림 4-4 값");
  // 전수 탐색(동적 계획법)과 비교
  const brute = (a, k) => { const n = a.length, pre = [0]; a.forEach((v) => pre.push(pre[pre.length - 1] + v)); let f = AL.range(n + 1, (i) => (i ? Infinity : 0));
    for (let j = 1; j <= k; j++) { const g = AL.range(n + 1, () => Infinity); for (let i = 0; i <= n; i++) for (let t = 0; t <= i; t++) g[i] = Math.min(g[i], Math.max(f[t], pre[i] - pre[t])); f = g.map((v, i) => Math.min(v, f[i])); } return f[n]; };
  const rr = AL.rng(5);
  for (let t = 0; t < 400; t++) { const a = AL.range(1 + rr.int(10), () => 1 + rr.int(20)), k = 1 + rr.int(5); if (mm(a, k).best !== brute(a, k)) c.ok(false, "minMaxLoad " + a + " " + k);
    for (let T = Math.max(...a); T <= AL.sum(a); T += 3) if (need(a, T + 1) > need(a, T)) c.ok(false, "단조"); }
  c.ok(true, "minMaxLoad = 동적 계획법(400개), 필요한 기사 수는 단조");
  c.eq(mm([5, 5, 5, 5], 2).steps[0], { lo: 5, hi: 20, mid: 12, need: 2, ok: true }, "퀴즈"); c.eq(mm([5, 5, 5, 5], 2).best, 10, "퀴즈 답");
}
// 실수 범위와 삼분 탐색
{
  const bis = c.fn("bisectSqrt"), tern = c.fn("ternaryMax", ["humpF", "flatF"]);
  const b = bis(2, 1e-9); c.eq([b.need, b.steps.length - 1], [31, 31], "√2, ε = 10⁻⁹: 31번"); c.has("⌈log₂(2 × 10⁹)⌉ = 31번", "식 설명");
  c.near((b.steps[31].lo + b.steps[31].hi) / 2, Math.SQRT2, 1e-9, "√2 값");
  const full = bis(2, 0); c.eq(full.steps.length - 1, 53, "53번째 반복 뒤 멈춤"); c.has("53번째 반복 뒤에", "본문");
  c.near(Math.log2(1000), 9.97, 5e-3, "log₂ 1000");
  const t = tern("tern", 0, 10, 1e-6), est = (t.steps[t.steps.length - 1].lo + t.steps[t.steps.length - 1].hi) / 2; c.near(est, 3, 1e-5, "꼭대기 p = 3");
  const fl = tern("flat", 0, 10, 1e-6), e2 = fl.steps[fl.steps.length - 1]; c.ok(e2.hi < 7 && fl.steps[1].hi < 7, "평평한 구간에서 꼭대기를 버린다");
  c.eq(Math.ceil(Math.log(1e8) / Math.log(1.5)), 46, "삼분 탐색 46번"); c.has("⌈log₁.₅ 10⁸⌉ = 46번 반복하고 f를 92번 잰다", "본문");
  c.eq(Math.ceil(Math.log(1e8) / Math.log((1 + Math.sqrt(5)) / 2)), 39, "황금 분할 39번"); c.eq(Math.ceil(Math.log2(1e8)), 27, "기울기 이분 27번");
  c.eq(Math.ceil(Math.log2(1000 / 1e-6)), 30, "퀴즈 30번");
}
// 지수 탐색과 보간 탐색
{
  const bp = c.fn("binProbes"), ip = c.fn("interpProbes"), ep = c.fn("expProbes"), pc = c.fn("probeCurve", ["distArray", "binProbes", "interpProbes", "expProbes"]), da = c.fn("distArray");
  for (const kind of ["unif", "skew", "exp"]) { const a = da(500, kind, 2); c.ok(a.every((v, i) => !i || v > a[i - 1]), kind + " 증가"); for (let i = 0; i < 500; i++) { const x = a[i]; if (bp(a, x)[0] !== i || ip(a, x)[0] !== i || ep(a, x)[0] !== i) c.ok(false, "세 탐색의 위치 " + kind + i); } if (ip(a, a[0] - 1)[0] !== -1 || ep(a, a[499] + 1)[0] !== -1 || bp(a, (a[3] + a[4]) / 2)[0] !== -1) c.ok(false, "없는 값"); }
  c.ok(true, "세 탐색이 모든 위치를 바르게 찾는다");
  { const a = Float64Array.from(AL.range(40, (i) => i)); const r = ep(a, 26); c.ok(r[0] === 26 && r[1] - 7 <= clog(15) && r[1] > 7, "그림 4-5: 7번 + 이분 탐색 4번 이하"); }
  const f = (v) => (v < 100 ? v.toFixed(1) : Math.round(v).toLocaleString("en-US"));
  const u = pc([1e6], "unif", "any", 1)[0], s = pc([1e6], "skew", "any", 1)[0], e = pc([1e6], "exp", "any", 1)[0];
  c.has(`이분 탐색 ${f(u.bin)}번, 보간 탐색은 균등한 배열에서 ${f(u.interp)}번, 제곱 배열에서 ${f(s.interp)}번, 지수 배열에서 ${f(e.interp)}번`, "n = 100만 평균");
  c.ok(u.interp < 6 && s.interp > u.bin && e.interp > 10000, "균등 < 이분 < 치우침, 지수는 수만 번 이상");
  c.near(Math.log2(Math.log2(1e6)), 4.3, 0.02, "log₂ log₂ 100만");
  const front = pc([1e6], "unif", "front", 1)[0]; c.ok(front.exp < front.bin && u.exp > u.bin, "지수 탐색: 앞쪽에서 이기고 무작위에서 진다");
}
c.done();
