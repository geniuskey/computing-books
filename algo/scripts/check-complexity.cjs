/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("complexity");
const dur = (s) => AL.dur(Number(s.toPrecision(3)));

// 도입
{ const A = (n) => 50 * n * Math.log2(n), B = (n) => n * n;
  c.near(A(100), 33219, 1, "A(100)"); c.has("A는 약 33,219번, B는 10,000번", "도입");
  c.near(A(1e6) / 1e9, 1, 0.01, "A(10⁶) ≈ 10억"); c.eq(dur(B(1e6) / 1e9), "16.7분", "16.7분"); c.has("10¹²번(약 16.7분)", "도입");
  let x = 2; while (B(x) <= A(x)) x++; c.ok(x === 439, "순위가 n = 439에서 뒤집힌다"); c.has("n = 439에서 뒤집힌다", "도입"); c.has("n = 439에서 뒤집히고", "핵심 정리"); }
c.near(1000 ** 3 / 6, 1.667e8, 0.001e8, "n³/6"); c.near((1000 * 1001 * 1002) / 6 - 1000 ** 3 / 6, 5e5, 2e3, "나머지 약 50만"); c.has("약 50만으로 0.3%", "본문");
c.near((1000 * 1001 * 1002 / 6 - 1e9 / 6) / (1000 * 1001 * 1002 / 6), 0.003, 0.0005, "0.3%");
const glog = c.fn("glog10");
c.near(Math.pow(10, glog("n log n", 1e7) - glog("n log n", 1e6)), 11.67, 0.005, "11.7배"); c.has("약 11.7배", "표·예측"); c.near(AL.log2(1e7), 23.25, 0.005, "log 1000만"); c.near(AL.log2(10), 3.32, 0.005, "log₂ 10");
{ let n = 2; while (2 ** n <= n ** 3) n++; c.ok(n === 10, "2ⁿ이 n³을 n = 10부터 앞선다"); c.ok(2 ** 9 < 9 ** 3, "n = 9까지"); }
c.near(Math.pow(10, glog("n!", 20)), AL.factorial(20), 1e5, "glog n!"); { let s = 0; for (let i = 2; i <= 3000; i++) s += Math.log10(i); c.near(glog("n!", 3000), s, 1e-3, "스털링"); }

// 증인
const F = c.fn("wtF"), wc = c.fn("witnessCheck", ["wtF", "wtG"]), truth = c.fn("wtTruth"), hint = c.fn("witnessHint", ["witnessCheck", "wtF", "wtG"]);
{ let n0 = 1; while (!(3 * n0 * n0 + 10 * n0 + 5 <= 4 * n0 * n0)) n0++; c.ok(n0 === 11, "c = 4이면 n₀ = 11"); c.ok(F("A", 10) === 405 && F("A", 11) === 478 && 4 * 121 === 484, "405, 478, 484");
  c.has("n = 10이면 405 &gt; 400".replace("&gt;", ">"), "본문"); c.has("n = 11이면 478 ≤ 484", "본문"); c.has("n = 10: f = 405 > 400", "그림"); c.ok(wc("A", "O", 4, 1, 11).ok && !wc("A", "O", 4, 1, 10).ok, "판정기: 11은 되고 10은 안 됨"); }
c.ok(wc("A", "O", 18, 1, 1).ok, "c = 18, n₀ = 1"); c.ok(wc("A", "W", 3, 1, 1).ok, "f ≥ 3n²");
c.ok(wc("B", "W", 0.25, 1, 12).ok && !wc("B", "W", 0.25, 1, 11).ok, "B: n ≥ 12"); c.ok(wc("C", "O", 1, 1, 105).ok && !wc("C", "O", 1, 1, 104).ok, "C: n₀ = 105");
const C = [0.05, 0.1, 0.25, 0.5, 1, 2, 3, 4, 5, 10, 20];
for (const p of ["A", "B", "C", "D"]) for (const m of ["O", "W", "T"]) {
  const h = hint(p, m, C);
  if (truth(p, m)) c.ok(h && wc(p, m, h.c, h.c1, h.n0).ok, `${p}${m}: 참이면 판정기가 받아들이는 증인이 있다`);
  else c.ok(h === null, `${p}${m}: 거짓이면 어떤 증인도 통과하지 못한다`);
}
{ const hits = [1, 1e3, 1e6, 1e9].map((n) => F("D", n) / n); c.ok(hits[3] > hits[2] && hits[2] > 10, "n log n ÷ n은 끝없이 커진다"); }

// 루프
const lc = c.fn("loopCount"); c.ok(lc(2, 1000) === 10 && lc(2, 1e5) === 17, "i *= 2: 10, 17"); c.has("n = 1000이면 10번, n = 10⁵이면 17번", "본문");
c.ok(lc(3, 1e5) === 1266714, "조화급수 1,266,714"); c.has("1,266,714번으로 n²의 0.013%", "본문"); c.near((1266714 / 1e10) * 100, 0.013, 0.0005, "0.013%");
c.ok(lc(3, 12) === 41, "그림 2-2 합 41"); c.has("합 = 41", "그림"); c.has("합은 41로, 12² = 144의 3분의 1에도", "캡션");
{ let h = 0; for (let i = 1; i <= 1e5; i++) h += 1 / i; c.near(lc(3, 1e5) / (1e5 * h), 1, 0.06, "n·Hₙ에 가까움(올림 때문에 조금 큼)"); }
{ // 루프를 문자 그대로 다시 세기(작은 n)
  const lit = [(n) => { let k = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) k++; return k; }, (n) => (n * (n - 1)) / 2, (n) => Math.ceil(Math.log2(n)), null, (n) => Math.floor(Math.sqrt(n)), (n) => n * Math.ceil(Math.log2(n)), null];
  [10, 100, 1000, 1e4, 1e5].forEach((n) => lit.forEach((f, id) => { if (f) c.ok(lc(id, n) === f(n), `조각 ${id + 1}, n = ${n}`); }));
  const NS = [1e3, 1e4, 1e5], ans = ["n²", "n²", "log n", "n log n", "√n", "n log n", "n"];
  ans.forEach((k, id) => { const r = NS.map((n) => lc(id, n) / Math.pow(10, glog(k, n))); c.ok(Math.abs(r[2] / r[1] - 1) < 0.12, `조각 ${id + 1}: 정답 함수와의 비율이 수렴 ${r}`); }); }

// 경우
c.ok(100 * 99 / 2 === 4950 && 100 * 99 / 4 === 2475, "4950, 2475"); c.has("n = 100이면 최악 4,950번, 평균 2,475번", "본문");
const cr = c.fn("caseRun");
{ const L = cr("lin", "rand", 30, 1, 2000), I = cr("ins", "rand", 30, 1, 2000);
  c.near(L.mean, 15.5, 0.6, "선형 탐색 평균 ≈ (n+1)/2"); c.ok(L.min >= 1 && L.max <= 30, "범위"); c.near(I.mean, 217.5, 6, "삽입 정렬 평균 ≈ n(n−1)/4"); c.ok(I.min > 0 && I.max < 435, "무작위로는 최선·최악이 안 나온다");
  const r = AL.rng(4); for (let t = 0; t < 50; t++) { const a = r.shuffle(AL.range(12, (i) => i)); c.ok(AL.sortTrace(a, "insertion", { record: false }).swaps === AL.inversions(a), "교환 = 역순쌍"); }
  c.ok(cr("ins", "skew", 30, 1, 200).mean > 380 && cr("lin", "skew", 30, 1, 2000).mean > 20, "치우친 입력이면 평균이 커진다"); }
c.ok(40 * 39 / 4 === 390, "퀴즈 390");

// 분할 상환
const g = c.fn("growCosts");
c.ok(g(16, "x2").copies === 15 && g(16, "x2").total === 31, "16: 15, 31"); c.has("n = 16이면 옮기기 15번에 총비용 31", "본문"); c.has("16번의 총비용 31 ≤ 3 × 16 = 48", "그림");
c.ok(g(1000, "x2").copies === 1023 && g(1000, "x2").total === 2023, "1000: 1023, 2023"); c.has("옮기기 1,023번에 총비용 2,023", "본문");
c.ok(g(1000, "k").copies === 49600 && g(1000, "k").total === 50600, "+10칸 49,600, 50,600"); c.has("1 + 11 + 21 + … + 991 = 49,600이고 총비용은 50,600", "예측 해설");
c.near(50600 / 2023, 25, 0.1, "약 25배");
for (let n = 1; n <= 3000; n++) { const x = g(n, "x2"); if (n % 7 === 0 || n < 100) c.ok(x.total < 3 * n && x.minBank >= 0, "두 배: 3n 미만, 잔고 ≥ 0"); }
{ const a = g(100000, "x15"); c.near(a.total / 1e5, 3.8, 0.1, "1.5배: 약 3.8"); c.ok(g(200, "x15").minBank < 0, "1.5배는 3코인으로 모자람");
  let ok4 = true; for (let n = 1; n <= 3000; n++) { const x = g(n, "x15"); if (x.total > 5 * n) ok4 = false; } c.ok(ok4, "1.5배는 5코인이면 충분"); c.has("5코인을 걷으면 충분하다", "노트"); }
c.ok(g(16, "x2").costs.join() === "1,2,3,1,5,1,1,1,9,1,1,1,1,1,1,1", "그림 2-3 막대");
const cf = c.fn("counterFlips"), pc = (x) => x.toString(2).split("1").length - 1;
for (let m = 1; m <= 300; m++) c.ok(AL.sum(cf(m)) === 2 * m - pc(m), "2n − 1의 개수");
c.ok(AL.sum(cf(16)) === 31, "16: 31"); c.has("n = 16이면 31번이다", "본문"); c.eq(cf(8), [1, 2, 1, 3, 1, 2, 1, 4], "그림 2-4"); c.has("1, 2, 1, 3, 1, 2, 1, 4로", "캡션"); c.has("8번 증가에 뒤집기 15번", "그림");
c.ok(AL.sum(cf(64)) === 127, "퀴즈 127");

// 한계
const mx = c.fn("maxN", ["glog10"]);
c.eq(["n!", "2ⁿ", "n³", "n²", "n√n", "n log n", "n"].map((k) => mx(k, 1e8)), [11, 26, 464, 10000, 215443, 4523071, 1e8], "1초 10⁸ 표");
["11", "26", "464", "10,000", "215,443", "4,523,071", "100,000,000"].forEach((s) => c.has(s, "표"));
{ const brute = (f) => { let n = 1; while (f(n + 1) <= 1e8) n++; return n; }; c.ok(brute((n) => n ** 3) === 464 && brute((n) => n * n) === 1e4 && brute((n) => 2 ** n) === 26 && brute((n) => AL.factorial(n)) === 11, "작은 표는 직접 세어도 같다"); }
c.near(2e5 * AL.log2(2e5) / 1e6, 3.52, 0.01, "352만"); c.has("n log n(약 352만 번)", "본문"); c.ok(4e10 === 2e5 * 2e5, "4×10¹⁰");
c.near(3e5 * AL.log2(3e5) / 1e6, 5.5, 0.05, "퀴즈 5.5×10⁶"); c.near(9e10 / AL.log2(3e5) / 1e9, 5, 0.1, "n²/log n ≈ 5×10⁹");
c.near(mx("n²", 1e9) / mx("n²", 1e8), Math.sqrt(10), 0.01, "√10배"); c.near(mx("n³", 1e9) / mx("n³", 1e8), 2.15, 0.01, "2.15배"); c.ok(mx("2ⁿ", 1e9) - mx("2ⁿ", 1e8) === 3, "2ⁿ은 3쯤");
c.done();
