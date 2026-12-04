/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("recursion");
const fmt = (x) => x.toLocaleString("en-US");

// 호출 스택
const ct = c.fn("callTrace");
{ const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1)), sum = (n) => (n === 0 ? 0 : n + sum(n - 1));
  for (let n = 0; n <= 7; n++) {
    const F = ct("fact", n), S = ct("sum", n), B = ct("fib", n), last = (e) => e[e.length - 1];
    c.ok(last(F).result === fact(n) && last(S).result === sum(n), `fact/sum(${n}) 결과`);
    c.ok(last(F).maxDepth === Math.max(1, n) && last(S).maxDepth === n + 1, `fact/sum(${n}) 깊이`);
    c.ok(last(F).stack.length === 0 && last(B).stack.length === 0, "끝나면 스택이 빈다");
    c.ok(F.every((e) => e.stack.length <= Math.max(1, n)), "깊이는 최대를 넘지 않는다");
  }
  const B7 = ct("fib", 7), L = B7[B7.length - 1];
  c.ok(L.result === 13 && L.calls === 41 && L.maxDepth === 7, "fib(7): 13, 41번, 깊이 7"); c.has("n = 7이면 호출이 41번인데 가장 깊을 때도 프레임은 7개다", "노트");
  c.ok(ct("fact", 4)[ct("fact", 4).length - 1].maxDepth === 4, "그림 3-1 깊이 4"); c.has("가장 깊을 때 4개", "캡션"); }
c.has("기본 재귀 한도를 1,000으로", "CPython");

// 피보나치
const fv = c.fn("fibValue"), fc = c.fn("fibCalls", ["fibValue"]), ftree = c.fn("fibTree");
{ const calls = (n) => (n <= 1 ? 1 : 1 + calls(n - 1) + calls(n - 2));
  for (let n = 0; n <= 20; n++) c.ok(fc(n) === calls(n), `C(${n}) = 2F(n+1) − 1`);
  for (let n = 2; n <= 8; n++) { const t = ftree(n).nodes; c.ok(t.length === fc(n), `트리 마디 수 ${n}`); for (let k = 1; k <= n; k++) c.ok(t.filter((d) => d.k === k).length === fv(n - k + 1), `fib(${k}) 횟수 F(n−k+1)`); }
  const t5 = ftree(5).nodes; c.ok(t5.filter((d) => d.k === 3).length === 2 && t5.filter((d) => d.k === 2).length === 3, "fib(5): fib(3) 2번, fib(2) 3번"); c.has("fib(5)는 fib(3)을 두 번, fib(2)를 세 번", "본문");
  c.ok(fv(31) === 1346269 && fc(30) === 2692537, "fib(30)"); c.has("2 × 1,346,269 − 1 = 2,692,537번", "예측"); c.has("fib(30)은 2,692,537번", "본문"); c.near(fc(30) / 1e4, 269, 0.5, "약 269만");
  c.ok(fc(40) === 331160281, "fib(40)"); c.has("fib(40)은 331,160,281번", "본문");
  c.ok(fc(50) === 40730022147, "fib(50)"); c.near(fc(50) / 1e8, 407, 0.4, "407억"); c.eq(AL.dur(Number((fc(50) / 1e9).toPrecision(3))), "40.7초", "40.7초"); c.has("약 40.7초", "본문");
  c.near(fv(41) / fv(40), 1.618, 0.001, "1.618"); c.has("2,692,537번", "핵심"); }

// 점화식과 마스터 정리
const ml = c.fn("masterLevels"), mc = c.fn("masterCase"), mp = c.fn("masterPredict");
{ const T = (a, b, d, n) => (n <= 1 ? 1 : a * T(a, b, d, n / b) + Math.pow(n, d));
  // 층별 합은 T(1) = 1인 실제 재귀와 같다
  for (const a of [1, 2, 3, 4, 8]) for (const b of [2, 3, 4]) for (const d of [0, 0.5, 1, 2]) for (const k of [2, 5, 8]) { const n = Math.pow(b, k); c.near(ml(a, b, d, k).total, T(a, b, d, n), 1e-6 * T(a, b, d, n), `T ${a},${b},${d},${k}`); }
  c.ok(T(2, 2, 1, 1024) === 11264 && ml(2, 2, 1, 10).total === 1024 * 10 + 1024, "11,264"); c.has("1024 × 10 + 1024 = 11,264", "본문");
  c.ok(ml(2, 2, 1, 4).total === 80 && ml(2, 2, 1, 4).levels.every((v) => v === 16), "그림 3-2: 80"); c.has("합은 80 = n log₂ n + n", "캡션");
  const A1 = ml(1, 2, 1, 5), A2 = ml(2, 2, 1, 5), A4 = ml(4, 2, 1, 5);
  c.ok(A1.total === 63 && A2.levels.every((v) => v === 32) && A4.total === 2016 && A4.levels[5] === 1024, "그림 3-3: 63, 32, 2016, 1024");
  c.has("합 63이 뿌리 32의 두 배를 넘지 않는다", "캡션"); c.has("맨 아래 층 1,024가 합 2,016의 절반을 넘는다", "캡션");
  c.ok(mc(1, 2, 0).kind === 2 && mc(1, 2, 0).text === "Θ(log n)", "이분 탐색"); c.ok(mc(2, 2, 1).text === "Θ(n log n)", "병합 정렬"); c.ok(mc(4, 2, 1).text === "Θ(n²)", "4T(n/2)+n");
  c.ok(mc(3, 2, 1).kind === 3 && mc(3, 2, 1).text === "Θ(n^1.585)", "카라츠바 1.585"); c.near(Math.log2(3), 1.585, 0.0005, "log₂ 3");
  c.ok(mc(3, 3, 1).kind === 2, "퀴즈 3T(n/3)+n"); c.ok(mc(2, 2, 2).kind === 1, "퀴즈 2T(n/2)+n²");
  // 예측 함수와의 비율이 깊이에 따라 수렴한다
  for (const [a, b, d] of [[1, 2, 1], [2, 2, 1], [4, 2, 1], [3, 2, 1], [8, 2, 2], [9, 3, 2], [2, 4, 0.5]]) {
    const M = mc(a, b, d), r = [10, 11, 12].map((k) => ml(a, b, d, k).total / mp(M, Math.pow(b, k)));
    c.ok(Math.abs(r[2] / r[1] - 1) < 0.1 && r[2] > 0.3 && r[2] < 5, `비율 수렴 ${a},${b},${d}: ${r}`);
  } }

// 하노이
const hm = c.fn("hanoiMove"), hr = c.fn("hanoiRemain", ["hanoiWhere"]), hn = c.fn("hanoiNext", ["hanoiWhere"]);
{ const solve = (n, s, t, v, out) => { if (n === 0) return; solve(n - 1, s, v, t, out); out.push([s, t]); solve(n - 1, v, t, s, out); };
  for (let n = 1; n <= 10; n++) { const m = []; solve(n, 0, 2, 1, m); c.ok(m.length === 2 ** n - 1, `하노이 ${n}: 2ⁿ − 1`); }
  const m10 = []; solve(10, 0, 2, 1, m10);
  { let p = [AL.range(10, (i) => 10 - i), [], []], big = 0, small = 0; for (const [s, t] of m10) { const d = p[s][p[s].length - 1]; if (d === 10) big++; if (d === 1) small++; p = hm(p, s, t).pegs; } c.ok(big === 1 && small === 512 && m10.length === 1023, "퀴즈: 1, 1023, 512"); }
  c.has("2¹⁰ − 1 = 1,023번", "퀴즈"); c.has("2⁹ = 512번", "퀴즈");
  // 모든 상태에서 BFS 거리와 hanoiRemain이 같고, hanoiNext가 1씩 줄인다
  for (let n = 1; n <= 5; n++) {
    const N = 3 ** n, enc = (p) => { let s = 0; for (let i = 0; i < 3; i++) for (const d of p[i]) s += i * 3 ** (d - 1); return s; }, dec = (s) => { const p = [[], [], []]; for (let d = n; d >= 1; d--) p[Math.floor(s / 3 ** (d - 1)) % 3].push(d); return p; };
    const dist = new Array(N).fill(-1), goal = enc([[], [], AL.range(n, (i) => n - i)]), q = [goal]; dist[goal] = 0;
    while (q.length) { const s = q.shift(), p = dec(s); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b) { const v = hm(p, a, b); if (v.ok) { const t = enc(v.pegs); if (dist[t] < 0) { dist[t] = dist[s] + 1; q.push(t); } } } }
    let ok = true;
    for (let s = 0; s < N; s++) { const p = dec(s); if (hr(p, n, 2) !== dist[s]) ok = false; const m = hn(p, n, 2); if (dist[s] === 0 ? m !== null : !(m && hm(p, m[0], m[1]).ok && dist[enc(hm(p, m[0], m[1]).pegs)] === dist[s] - 1)) ok = false; }
    c.ok(ok, `하노이 ${n}개: 모든 상태에서 남은 최소 이동과 다음 수가 맞다`);
  }
  c.ok(!hm([[2], [1], []], 0, 1).ok && hm([[2], [1], []], 1, 0).ok, "규칙 판정");
  const big = 2n ** 64n - 1n; c.eq(fmt(big), "18,446,744,073,709,551,615", "2⁶⁴ − 1"); c.has("18,446,744,073,709,551,615번", "본문");
  c.near(Number(big) / (365.2425 * 86400) / 1e8, 5850, 6, "약 5,850억 년"); c.has("약 5,850억 년", "본문"); c.has("1883년", "뤼카"); }

// 빠른 거듭제곱
const pd = c.fn("powDist");
{ const pc = (n) => n.toString(2).split("1").length - 1, formula = (n) => Math.floor(Math.log2(n)) + pc(n) - 1;
  const d1000 = pd(1000); for (let n = 2; n <= 1000; n++) c.ok(pd(n)[1] === formula(n), `powDist(${n}) = 공식`);
  c.ok(d1000.length === 1001, "len");
  c.ok(formula(13) === 5 && pd(13)[1] === 5, "x¹³: 5"); c.has("모두 5번이고 단순한 방법은 12번", "본문"); c.ok((13).toString(2) === "1101", "1101₂");
  c.ok(formula(100) === 8, "x¹⁰⁰: 8"); c.has("x¹⁰⁰은 8번 대 99번", "본문"); c.ok(formula(1e9) === 41, "10억: 41"); c.has("41번 대 10억 − 1번", "본문");
  c.ok(formula(15) === 6, "x¹⁵ 이진 6번"); { const ch = [1, 2, 3, 6, 12, 15]; c.ok(ch.slice(1).every((v, i) => ch.slice(0, i + 1).some((a) => ch.slice(0, i + 1).includes(v - a))) && ch.length - 1 === 5, "덧셈 사슬 5번"); } c.has("이진 방법으로 6번이지만", "본문");
  c.ok(formula(64) === 6, "퀴즈 x⁶⁴: 6"); c.has("⌊log₂ 64⌋ + 1 − 1 = 6", "퀴즈");
  const pw = (x, n) => (n === 0 ? [1n, 0] : (() => { const [h, m] = pw(x, n >> 1); return n % 2 ? [h * h * x, m + (m === 0 && h === 1n ? 0 : 1) + 1] : [h * h, m + 1]; })());
  for (let n = 1; n <= 64; n++) c.ok(pw(3n, n)[0] === 3n ** BigInt(n), `power(3, ${n}) 값`); }

// 카라츠바
const ka = c.fn("karatsuba", ["digitsTrim", "digitsAdd", "digitsSub", "schoolMul"]), sm = c.fn("schoolMul", ["digitsTrim"]), rd = c.fn("randDigits");
{ const big = (a) => BigInt(a.slice().reverse().join("")), r = AL.rng(7);
  for (let t = 0; t < 300; t++) { const dx = 1 + r.int(40), dy = 1 + r.int(40), x = rd(r, dx), y = rd(r, dy); const k = ka(x, y), s = sm(x, y); c.ok(big(k.prod) === big(x) * big(y) && big(s.prod) === big(x) * big(y), `곱 ${dx}×${dy}`); c.ok(s.mults === dx * dy, "학교 곱셈 = n²"); }
  for (let d = 1; d <= 64; d++) { const r2 = AL.rng(100 + d), x = rd(r2, d), y = rd(r2, d); c.ok(x.length === d && (d === 1 || x[d - 1] > 0), "n자리"); }
  c.ok(1024 * 1024 === 1048576 && 3 ** 10 === 59049, "1,048,576, 59,049"); c.near(1048576 / 59049, 17.8, 0.05, "17.8배"); c.has("3¹⁰ = 59,049번으로 약 17.8배 적다", "본문");
  { const M = (n) => (n === 1 ? 1 : 3 * M(n / 2)); c.ok(M(1024) === 59049, "M(1024)"); }
  { const r3 = AL.rng(11), x = rd(r3, 1024), y = rd(r3, 1024), k = ka(x, y); c.ok(big(k.prod) === big(x) * big(y) && k.mults >= 59049 && k.mults < 1048576 / 10, `1024자리 실제 ${k.mults}: 59,049 이상, 조금 많다`); }
  { const r4 = AL.rng(3), x = rd(r4, 64), y = rd(r4, 64); c.ok(ka(x, y).mults < 64 * 64, "64자리에서 카라츠바가 적다"); } }

// 분할 정복 최대 부분 배열
const dc = c.fn("dcTrace");
{ const A = [2, -3, 4, -1, 3, -5, 2, 4, -6, 1], T = dc(A);
  c.ok(T.best === 7 && T.kadane === 7 && T.calls === 19, "1장의 예: 7, 19번"); c.has("호출이 2n − 1 = 19번", "노트"); c.has("카데인의 답 7과 같다", "노트");
  { const s = A.slice(2, 8).reduce((x, y) => x + y, 0); c.ok(s === 7, "구간 2..7 합 7"); }
  const r = AL.rng(5);
  for (let t = 0; t < 300; t++) { const n = 1 + r.int(30), a = AL.range(n, () => r.int(21) - 10), X = dc(a); let best = -Infinity; for (let i = 0; i < n; i++) { let s = 0; for (let j = i; j < n; j++) { s += a[j]; best = Math.max(best, s); } } c.ok(X.best === best && X.kadane === best && X.calls === 2 * n - 1, `무작위 ${n}`); const last = X.events[X.events.length - 1]; c.ok(last.ret === best, "마지막 사건이 답"); }
  { const n = 1024, X = dc(AL.range(n, (i) => (i % 3) - 1)); c.ok(X.adds === n * Math.log2(n), "가운데 덧셈 = n log n (n = 2ᵏ)"); } }
c.done();
