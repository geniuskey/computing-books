/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("intro");
const num = (v) => v.toLocaleString("en-US");
const dur = (s) => AL.dur(Number(s.toPrecision(3)));
const brute = (a) => { let b = -Infinity; for (let i = 0; i < a.length; i++) { let s = 0; for (let j = i; j < a.length; j++) { s += a[j]; b = Math.max(b, s); } } return b; };

// 1부터 n까지
const sumTrace = c.fn("sumTrace");
for (let n = 1; n <= 10; n++) for (const m of ["loop", "formula", "rec"]) { const ev = sumTrace(m, n), last = ev[ev.length - 1]; c.ok(last.result === (n * (n + 1)) / 2, `${m} ${n} 결과`); }
{ const L = sumTrace("loop", 100), F = sumTrace("formula", 100), R = sumTrace("rec", 100); const e = (x) => x[x.length - 1];
  c.ok(e(L).add === 100 && e(F).add + e(F).mul + e(F).div === 3 && e(R).add === 100 && e(R).calls === 101, "n = 100: 100, 3, 100 + 101");
  c.ok(Math.max(...R.map((x) => (x.stack ? x.stack.length : 0))) === 101, "재귀 스택 n + 1층"); }
c.has("n = 100이면 5,050이다", "5050"); c.ok((100 * 101) / 2 === 5050, "5050 계산");
c.has("반복은 덧셈 100번, 공식은 연산 3번, 재귀는 덧셈 100번에 함수 호출 101번", "본문");
c.has("2⁶³ − 1 ≈ 9.22×10¹⁸", "64비트"); c.near((2 ** 63 - 1) / 1e18, 9.22, 0.005, "2^63");
{ const lim = 2n ** 63n - 1n; let lo = 1n, hi = 10n ** 10n; while (lo < hi) { const m = (lo + hi + 1n) / 2n; if (m * (m + 1n) <= lim) lo = m; else hi = m - 1n; } c.ok(lo > 3000000000n && lo < 3100000000n, "n(n+1) 넘침 경계 약 30억: " + lo); }
c.ok(BigInt(1e9) * BigInt(1e9 + 1) < 2n ** 63n, "n = 10⁹은 안 넘친다");

// 예제 배열
const A = [2, -3, 4, -1, 3, -5, 2, 4, -6, 1];
const bestRange = c.fn("bestRange"); c.eq(bestRange(A), [2, 7, 7], "3일~8일 합 7");
c.has("답은 3일부터 8일까지를 묶은 합 7이다", "본문"); c.has("증가한 날만 골라 더하면 16", "양수 합");
c.ok(A.filter((x) => x > 0).reduce((s, x) => s + x) === 16 && Math.max(...A) === 4, "16과 4");
c.has("3일~8일을 묶으면 합 7", "그림 1-2");
{ const b = A.slice(0, 6); c.eq(bestRange(b), [2, 4, 6], "그림 1-3 가장 큰 칸 6"); c.has("가장 큰 칸: 6 = a[2] + a[3] + a[4]", "그림 1-3");
  const kd = []; let cur = b[0]; kd.push(cur); for (let j = 1; j < 6; j++) { cur = Math.max(b[j], cur + b[j]); kd.push(cur); } c.eq(kd, [2, -1, 4, 3, 6, 1], "열마다 최댓값 = 카데인 cur"); }

// 덧셈 수
const cub = c.fn("maxSubCubic"), quad = c.fn("maxSubQuad"), kad = c.fn("maxSubKadane"), adds = c.fn("raceAdds");
const raceRun = c.fn("raceRun", ["maxSubCubic", "maxSubQuad", "maxSubKadane", "raceAdds"]);
{ const r = AL.rng(5); for (let t = 0; t < 300; t++) { const n = 1 + r.int(30), a = AL.range(n, () => r.int(41) - 20), b = brute(a);
    const o = [cub(a), quad(a), kad(a)]; o.forEach((x, k) => { c.ok(x.best === b, "세 풀이 답 = 전수 탐색"); c.ok(x.adds === adds(k, n), "센 덧셈 = 공식"); }); } }
c.eq([adds(0, 10), adds(1, 10), adds(2, 10)], [220, 55, 9], "n = 10"); c.has("n = 10이면 220, 55, 9번", "본문");
c.eq([adds(0, 1000), adds(1, 1000), adds(2, 1000)], [167167000, 500500, 999], "n = 1000"); c.has("167,167,000번, 500,500번, 999번", "본문");
c.near(adds(0, 1000) / 999, 167334, 1, "약 17만 배"); c.has("167,167,000 ÷ 999 ≈ 167,334", "예측 해설");
{ const n = 2e5; c.near(adds(0, n), 1.33e15, 0.01e15, "1.33e15"); c.eq([dur(adds(0, n) / 1e9), dur(adds(1, n) / 1e9), dur(adds(2, n) / 1e9)], ["15.4일", "20초", "200 µs"], "20만");
  c.has("덧셈 약 1.33×10¹⁵번으로 15.4일, 둘째는 2.0×10¹⁰번으로 20초, 카데인은 199,999번으로 200 µs", "본문"); c.has("15일이 넘게", "도입"); c.has("200 µs면 끝난다", "도입"); }
{ const n = 1e6; c.eq([AL.dur(adds(0, n) / 1e9, 2), dur(adds(1, n) / 1e9), dur(adds(2, n) / 1e9)], ["5.3년", "8.33분", "1 ms"], "100만"); c.has("약 5.3년, 8.33분, 1 ms다", "본문"); }
{ const maxn = (k) => { let lo = 1, hi = 2e9; while (lo < hi) { const m = Math.floor((lo + hi + 1) / 2); if (adds(k, m) <= 1e9) lo = m; else hi = m - 1; } return lo; };
  c.eq([maxn(0), maxn(1)], [1816, 44720], "1초 최대 n"); c.ok(maxn(2) === 1e9 + 1, "카데인 약 10억"); c.has("첫 풀이가 1,816, 둘째가 44,720, 카데인이 약 10억", "본문");
  c.near(Math.cbrt(10), 2.15, 0.005, "10^(1/3)"); }
{ const r = raceRun(300, 1); c.ok(r.rows.every((x) => x.real) && r.rows.every((x) => x.best === r.rows[0].best), "n = 300 세 풀이 모두 실행, 답 일치");
  const r2 = raceRun(2000, 1); c.ok(!r2.rows[0].real && r2.rows[1].real && r2.rows[2].real && r2.rows[1].best === r2.rows[2].best, "n = 2000: 첫 풀이는 공식");
  const r3 = raceRun(1e7, 1); c.ok(r3.rows.every((x) => !x.real), "n = 10⁷은 공식"); }

// 카데인 판정
const judge = c.fn("kadaneJudge");
c.ok(judge(3, -2, "extend").ok && !judge(3, -2, "start").ok && judge(-1, 5, "start").ok && !judge(-1, 5, "extend").ok && judge(0, 4, "extend").ok && judge(0, 4, "start").ok, "판정 규칙");
{ const r = AL.rng(9); for (let t = 0; t < 300; t++) { const n = 1 + r.int(12), a = AL.range(n, () => r.int(19) - 9); let cur = a[0], best = a[0];
    for (let i = 1; i < n; i++) { const j = judge(cur, a[i], "extend"); const pick = j.right === "start" ? "start" : "extend"; c.ok(judge(cur, a[i], pick).ok, "정답 선택은 통과"); cur = pick === "start" ? a[i] : cur + a[i]; best = Math.max(best, cur);
      c.ok(cur === Math.max(a[i], cur === a[i] ? a[i] : cur), "자명"); }
    c.ok(best === brute(a), "판정을 따라가면 전수 탐색과 같은 답"); } }
const parseArr = c.fn("parseArr"); c.eq(parseArr("2, −3, 4", 2, 14), [2, -3, 4], "입력 파싱"); c.ok(parseArr("1", 2, 14) === null && parseArr("1, x", 2, 14) === null && parseArr("1, 200", 2, 14) === null, "잘못된 입력");
{ let cur = 3, best = 3; const q = [3, -5, 4, -1, 2], cs = [3]; for (let i = 1; i < 5; i++) { cur = Math.max(q[i], cur + q[i]); best = Math.max(best, cur); cs.push(cur); } c.eq(cs, [3, -2, 4, 3, 5], "퀴즈 cur"); c.ok(best === 5, "퀴즈 best"); }

// 오답과 반례
const wrong = c.fn("wrongMax"), find = c.fn("findCounter", ["wrongMax", "maxSubCubic"]);
c.ok(wrong("pos", [5, -10, 5]).best === 10 && brute([5, -10, 5]) === 5, "양수만 더하기 반례");
c.ok(wrong("pos", [1, 2, 3]).best === brute([1, 2, 3]) && wrong("pos", [0, 0, 0]).best === brute([0, 0, 0]), "예측 해설의 두 보기는 반례가 아니다");
c.ok(wrong("max", [1, 1]).best === 1 && wrong("zero", [-1]).best === 0 && wrong("negreset", [3, -1, 3]).best === 3 && brute([3, -1, 3]) === 5 && wrong("total", [-1, 2, 2]).best === 3, "다른 오답들의 반례");
{ const r = AL.rng(3); for (let t = 0; t < 2000; t++) { const n = 1 + r.int(8), a = AL.range(n, () => r.int(19) - 9), b = brute(a);
    if (a.every((x) => x < 0)) c.ok(wrong("zero", a).best === 0, "zero는 모두 음수에서만 틀림"); else c.ok(wrong("zero", a).best === b, "zero는 그 밖에서 맞음");
    if (a.every((x) => x >= 0)) c.ok(wrong("pos", a).best === b && wrong("total", a).best === b, "모두 0 이상이면 양수 합·전체 합이 맞다"); } }
["pos", "max", "zero", "negreset", "total"].forEach((k) => { const f = find(k, 4, 1, 100000); c.ok(f.ok && wrong(k, f.arr).best !== brute(f.arr), `${k} 무작위 반례`); });
c.near(Math.pow(9 / 19, 8) * 100, 0.25, 0.005, "(9/19)^8 ≈ 0.25%"); c.near(Math.pow(19 / 9, 8), 395, 1, "평균 약 395번"); c.has("(9/19)⁸ ≈ 0.25%라서 평균 약 395번", "본문");
{ const tries = AL.range(40, (s) => find("zero", 8, s + 1, 100000).tries); const m = AL.mean(tries); c.ok(m > 200 && m < 700, "원소 8개 zero: 시도가 수백 번 " + m); }

// 선형 탐색
const lin = c.fn("linTrace");
{ const a = [5, 8, 1, 9, 3, 7, 2, 6]; a.forEach((x, i) => c.ok(lin(a, x).cmp === i + 1 && lin(a, x).idx === i, "위치 k면 k + 1번")); c.ok(lin(a, 100).cmp === 8 && lin(a, 100).idx === -1, "없으면 n번");
  c.near(AL.mean(a.map((x) => lin(a, x).cmp)), 4.5, 1e-12, "평균 4.5"); c.has("(1 + … + 8) ÷ 8 = 4.5번", "그림 1-4"); c.has("평균 4.5 (값이 있을 때)", "그림 1-4 글"); }
c.ok(45 / 9 === 5, "퀴즈 9개 평균 5"); c.ok(4 * 5 * 6 / 6 === 20 && 4 + 6 + 6 + 4 === 20, "퀴즈 20번");

// 어림
const ops = c.fn("opsLog10"), tl = c.fn("timeLog10", ["opsLog10"]), tt = c.fn("timeText");
c.near(Math.pow(10, ops("n²", 50000)), 2.5e9, 1, "교차로 쌍"); c.eq(tt(tl("n²", 50000, 1e9)), "2.5초", "2.5초"); c.has("2.5×10⁹번이므로 약 2.5초", "본문");
c.near(Math.pow(10, ops("n log n", 30000)), 446180, 1, "가게 정렬"); c.eq(tt(tl("n log n", 30000, 1e9)), "446 µs", "0.446 ms"); c.has("약 446,180번이라 0.446 ms", "본문");
c.eq(tt(tl("n", 3e6, 1e9)), "3 ms", "3 ms"); c.has("300만 명을 앞에서부터 훑으면 3 ms", "본문");
c.near(Math.pow(10, ops("n!", 20)) / 1e18, 2.43, 0.005, "20!"); c.eq(tt(tl("n!", 20, 1e9)), "77년", "77년"); c.has("20! ≈ 2.43×10¹⁸가지라서 약 77년", "본문");
c.near(AL.factorial(20), 2432902008176640000, 1e4, "20! 정확값");
{ let s = 0; for (let i = 2; i <= 1500; i++) s += Math.log10(i); c.near(ops("n!", 1500), s, 1e-3, "스털링 근사"); }
c.near(Math.pow(10, ops("log n", 200000)), AL.log2(200000), 1e-9, "log n");
c.ok(Math.abs(tl("n²", 1e5, 1e9) - 1) < 1e-12, "퀴즈: 10¹⁰ ÷ 10⁹ = 10초");
c.ok([0, 10, 20, 30, 44].every((i) => { const n = Math.round(Math.pow(10, 1 + i / 4)); return ["log n", "n", "n log n", "n²", "n³", "2ⁿ", "n!"].every((k) => Number.isFinite(tl(k, n, 1e8)) && typeof tt(tl(k, n, 1e8)) === "string" && !/NaN|undefined/.test(tt(tl(k, n, 1e8)))); }), "슬라이더 전 범위에서 숫자가 나온다");

// 업다운
const ud = c.fn("updownGuesses"), us = c.fn("updownStats", ["updownGuesses"]);
for (const N of [100, 1000]) for (let x = 1; x <= N; x++) for (const s of ["seq", "jump", "half"]) { const g = ud(s, N, x); c.ok(g[g.length - 1] === x && g.every((v) => v >= 1 && v <= N), "전략은 언제나 맞힌다"); }
c.eq(us("seq", 100), { worst: 100, avg: 50.5 }, "차례로 100"); c.eq(us("jump", 100).worst, 19, "건너뛰기 최악 19"); c.eq(us("half", 100), { worst: 7, avg: 5.8 }, "가운데 7, 5.8");
c.has("최악 19번이다", "본문"); c.has("최악 7번, 평균 5.8번이다", "본문");
c.eq(us("half", 1000).worst, 10, "1000에서 10번"); c.eq(us("jump", 1000).worst, 62, "1000 건너뛰기 62"); c.has("그 전략의 최악은 62번이다", "예측 해설");
c.ok(2 ** 10 >= 1000 && 2 ** 9 < 1000, "2^10 = 1024");
c.near(AL.log2(1e6), 19.9, 0.05, "log₂ 100만"); c.near(AL.log2(1e9), 29.9, 0.05, "log₂ 10억"); c.near(AL.log2(1000), 10, 0.05, "log₂ 1000");
c.has("log₂ 100만 ≈ 19.9, log₂ 10억 ≈ 29.9다", "본문");
c.done();
