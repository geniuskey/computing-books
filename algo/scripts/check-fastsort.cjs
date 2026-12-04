/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 6장 병합 정렬과 퀵 정렬: 본문 숫자와 장 안의 계산 함수를 다시 확인한다. */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("fastsort");
const T = (a, al, o = {}) => AL.sortTrace(a, al, Object.assign({ record: false }, o));
const f = (v) => v.toLocaleString("en-US");
const perm = AL.makeArray(1000, "perm", 1), sorted = AL.range(1000, (i) => i + 1);

// 도입
c.eq((200000 * 200000) / 4, 1e10, "n²/4 = 100억"); c.has("약 100억 번", "도입");
c.near(200000 * Math.log2(200000), 3.52e6, 0.01e6, "n log₂ n ≈ 350만"); c.has("약 350만 번", "도입");
c.ok(1e10 / (200000 * Math.log2(200000)) > 2800, "3,000배 가까이");
// 병합 정렬과 그림 6-1
{
  const b = [5, 2, 4, 7, 1, 3, 2, 6], ms = c.fn("mergeTrace"), t = ms(b);
  c.eq(t.cmp, 17, "그림 6-1 비교 17"); c.eq(T(b, "merge").cmp, 17, "sortTrace와 같다"); c.has("4 + 6 + 7 = 17번", "캡션");
  // 층별 비교: 길이 2, 4, 8 병합
  const lv = { 2: 0, 4: 0, 8: 0 }; let prev = 0;
  t.steps.forEach((s) => { if (s.cmp > prev) { lv[s.hi - s.lo + 1] += s.cmp - prev; prev = s.cmp; } });
  c.eq([lv[2], lv[4], lv[8]], [4, 6, 7], "층별 4, 6, 7");
  const worst = (n) => { const L = Math.ceil(Math.log2(n)); return n * L - 2 ** L + 1; };
  c.eq(worst(1000), 8977, "최악 공식"); c.has("n = 1,000이면 8,977번", "본문");
  const W = (n) => (n <= 1 ? 0 : W(n >> 1) + W(n - (n >> 1)) + n - 1);
  for (let n = 1; n <= 64; n++) c.ok(worst(n) === W(n) || n === 1, "최악 공식 = 점화식 " + n);
  c.has(`무작위 순열에서는 ${f(T(perm, "merge").cmp)}번`, "무작위 1,000");
  const r = AL.rng(3);
  for (let t2 = 0; t2 < 400; t2++) { const a = AL.range(r.int(30), () => r.int(8)), x = ms(a), y = T(a, "merge");
    if (x.cmp !== y.cmp || x.writes !== y.writes || x.out.join() !== AL.sorted(a).join() || x.cmp > a.length * Math.ceil(Math.log2(Math.max(1, a.length)))) c.ok(false, "mergeTrace " + a); }
  c.ok(true, "mergeTrace = sortTrace 병합, 비교 ≤ n⌈log₂ n⌉");
  // 안정성: 같은 값은 왼쪽 먼저
  const objs = [3, 1, 3, 2, 1, 3].map((v, i) => ({ v, i })), out = T(objs, "merge").out;
  c.ok(out.every((o, k) => !k || o.v > out[k - 1].v || o.i > out[k - 1].i), "병합 정렬 안정");
  // 예측: 정렬된 입력
  c.eq(T(sorted, "merge").cmp, 5044, "정렬된 1,000개"); c.has("정확히 5,044번", "예측 해설"); c.has("8,718번", "예측 질문");
  c.eq(T(sorted, "merge").writes, T(perm, "merge").writes, "쓰기는 입력과 무관");
}
// 직접 해보기: 병합 머리
{
  const pick = c.fn("mergePick"), r = AL.rng(5);
  for (let t = 0; t < 300; t++) {
    const A = AL.sorted(AL.range(1 + r.int(6), () => r.int(6))).map((v) => ({ v, s: "A" })), B = AL.sorted(AL.range(1 + r.int(6), () => r.int(6))).map((v) => ({ v, s: "B" }));
    const av = A.map((x) => x.v), bv = B.map((x) => x.v); let ia = 0, ib = 0, cmp = 0; const out = [];
    for (;;) { const w = pick(av, bv, ia, ib); if (w === "done") break; if (ia < av.length && ib < bv.length) cmp++; out.push(w === "A" ? A[ia++] : B[ib++]); }
    const ref = T(A.concat(B), "merge").out;
    if (out.map((x) => x.v + x.s).join() !== ref.map((x) => x.v + x.s).join() || cmp > av.length + bv.length - 1) c.ok(false, "mergePick");
  }
  c.ok(true, "mergePick: 병합 정렬과 같은 순서(같으면 A), 비교 ≤ m + k − 1");
  let ia = 0, ib = 0, cmp = 0; const A = [1, 4, 9], B = [2, 3, 10, 11];
  for (;;) { const w = pick(A, B, ia, ib); if (w === "done") break; if (ia < 3 && ib < 4) cmp++; w === "A" ? ia++ : ib++; }
  c.eq(cmp, 5, "퀴즈 1");
}
// 분할
{
  const pt = c.fn("partitionTrace"), r = AL.rng(7);
  const q = pt([3, 8, 2, 5, 1, 4], "lomuto"); c.eq([q.split, q.out], [3, [3, 2, 1, 4, 8, 5]], "퀴즈 2"); c.has("[3, 2, 1, 4, 8, 5]", "퀴즈 2 해설");
  let ls = 0, hs = 0;
  for (let t = 0; t < 500; t++) {
    const n = 2 + r.int(14), a = r.int(2) ? r.shuffle(AL.range(n, (i) => i + 1)) : AL.range(n, () => 1 + r.int(4));
    const L = pt(a, "lomuto"), H = pt(a, "hoare"), p = a[n - 1], h0 = a[0];
    if (!(L.out.slice(0, L.split).every((x) => x < p) && L.out[L.split] === p && L.out.slice(L.split + 1).every((x) => x >= p) && L.cmp === n - 1)) c.ok(false, "로무토 " + a);
    if (!(H.split >= 0 && H.split < n - 1 && H.out.slice(0, H.split + 1).every((x) => x <= h0) && H.out.slice(H.split + 1).every((x) => x >= h0))) c.ok(false, "호어 " + a);
    if (n >= 8 && a.length === new Set(a).size) { ls += L.swaps; hs += H.swaps; }
  }
  c.ok(true, "partitionTrace 불변식"); c.ok(hs < 0.6 * ls, `호어 교환이 더 적다 (${hs} vs ${ls})`);
  const s12 = AL.range(12, (i) => i + 1); c.eq([pt(s12, "lomuto").split, pt(s12, "hoare").split], [11, 0], "정렬됨 11 : 0, 1 : 11");
  c.has("로무토는 11 : 0, 호어는 1 : 11", "해볼 것");
}
// 피벗과 최악
{
  const s = T(sorted, "quick"); c.eq([s.cmp, s.maxDepth], [499500, 999], "정렬됨 + 마지막 피벗"); c.has("비교 499,500번, 재귀 깊이 999", "본문");
  const q = T(perm, "quick").cmp; c.near(q, 11600, 50, "약 11,600"); c.near(499500 / q, 43, 0.5, "약 43배");
  const bal = (n) => (n <= 1 ? 0 : n - 1 + bal((n - 1) >> 1) + bal(n - 1 - ((n - 1) >> 1)));
  c.eq([bal(15), (15 * 14) / 2], [34, 105], "그림 6-3"); c.has("깊이 3에 비교 34번", "캡션"); c.has("깊이 14에 비교 105번", "캡션");
  c.near(bal(1000), 8000, 50, "1,000 균형 약 8,000"); c.has("약 8,000번 대 499,500번", "캡션");
  const pv = c.fn("pivotTable"), nlg = 1000 * Math.log2(1000), by = (sh) => Object.fromEntries(pv(1000, sh, 1).map((x) => [x.pivot, x]));
  for (const sh of ["sorted", "reversed"]) { const t = by(sh); c.ok(t.first.cmp > 4e5 && t.last.cmp > 4e5 && t.first.depth > 400 && t.middle.cmp < 1.2 * nlg && t.median3.cmp < 2 * nlg, sh + ": 끝 피벗 n²/2, 가운데·중앙값은 n log n"); }
  const o = by("organ"); c.ok(o.middle.cmp > 5 * nlg, `올라갔다 내려감: 가운데 피벗도 나쁘다 (${o.middle.cmp})`);
  const fw = by("few"); c.ok(Object.values(fw).every((x) => x.cmp > 5 * nlg), "같은 값 많음: 모두 느리다");
  const pm = by("perm"); c.ok(Object.values(pm).every((x) => x.cmp < 1.3 * 1.39 * nlg), "무작위: 모두 n log n");
}
// 평균
{
  const ex = c.fn("quickExpected"), smp = c.fn("quickSamples");
  c.has(`약 ${f(Math.round(ex(1000)))}번`, "정확한 평균"); c.near(2 * 1000 * Math.log(1000), 13816, 1, "2n ln n"); c.has("2n ln n ≈ 13,816", "본문");
  c.near(2 * 0.5772156649 - 4, -2.85, 0.01, "낮은 차수 항 −2.85n"); c.near(2 * Math.LN2, 1.39, 0.005, "2 ln 2 ≈ 1.39");
  // 점화식 C(n) = n − 1 + (2/n)ΣC(k)과 같은지
  const C = [0]; let sum = 0; for (let n = 1; n <= 300; n++) { C[n] = n - 1 + (2 / n) * sum; sum += C[n]; } for (const n of [1, 2, 10, 300]) c.near(ex(n), C[n], 1e-6, "기댓값 공식 " + n);
  // 작은 n에서 모든 순열의 평균과 같은지
  const perms = (a) => (a.length <= 1 ? [a] : [].concat(...a.map((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).map((q) => [x].concat(q)))));
  c.near(AL.mean(perms([1, 2, 3, 4, 5, 6]).map((p) => T(p, "quick").cmp)), ex(6), 1e-9, "n = 6 전수 평균");
  const xs = smp(AL.rng(1), 1000, 4000), m = AL.mean(xs), sd = Math.sqrt(AL.mean(xs.map((x) => (x - m) ** 2)));
  c.ok(Math.abs(m - ex(1000)) < 60, `표본 평균 ${m.toFixed(1)}`); c.ok(sd / m > 0.05 && sd / m < 0.07, "표준편차 약 6%"); c.ok(AL.max(xs) / m < 1.4, "가장 나쁜 경우 1.4배 안쪽");
  c.near(sd, Math.sqrt(7 - (2 * Math.PI ** 2) / 3) * 1000, 40, "표준편차 이론값");
}
// 3-way
{
  const dup = c.fn("dupCounts", ["threeWayCount"]), tw = c.fn("threeWayCount");
  const k1 = dup(2000, 1, 1); c.eq([k1.lomuto.cmp, k1.three.cmp], [1999000, 3998], "k = 1"); c.has("1,999,000번을 비교하지만 3-way는 2(n − 1) = 3,998번", "해볼 것");
  c.has("1,999,000번(n(n − 1)/2)", "예측");
  const big = dup(2000, 2048, 1); c.ok(big.three.cmp > big.lomuto.cmp && Math.abs(big.three.cmp - big.hoare.cmp) < 0.1 * big.hoare.cmp, "큰 k: 로무토보다 비싸고 호어와 비슷");
  c.ok(dup(2000, 4, 1).three.maxDepth <= 8 && dup(2000, 4, 1).lomuto.maxDepth > 400, "작은 k: 3-way 깊이 작음, 로무토 깊음");
  const r = AL.rng(11); for (let t = 0; t < 300; t++) { const a = AL.range(r.int(40), () => r.int(5)); if (tw(a).out.join() !== AL.sorted(a).join()) c.ok(false, "3-way 결과"); } c.ok(true, "threeWayCount 정렬");
}
// 힙 정렬
{
  const b = [5, 2, 4, 7, 1, 3, 2, 6], hv = c.fn("heapView"), tr = AL.sortTrace(b, "heap");
  const di = tr.ops.findIndex((o) => o[0] === "d"), heap = AL.replay(b, tr.ops, di - 1).a;
  c.eq(heap, [7, 6, 4, 5, 1, 3, 2, 2], "그림 6-4 힙"); c.ok(heap.every((v, i) => !i || heap[(i - 1) >> 1] >= v), "최대 힙"); c.has("[7, 6, 4, 5, 1, 3, 2, 2]", "캡션");
  c.eq(hv(b, tr.ops, di - 1).phase, "build", "힙 만들기 끝까지 1단계"); c.eq(hv(b, tr.ops, di).phase, "sort", "첫 교환부터 2단계"); c.eq(hv(b, tr.ops, di + 1).size, 7, "확정 뒤 힙 크기");
  c.eq(hv(b, tr.ops, tr.ops.length).size, 0, "끝");
  const H = T(perm, "heap").cmp, Q = T(perm, "quick").cmp; c.ok(H > Q && H < 2 * 1000 * Math.log2(1000), "힙 비교 > 퀵, < 2n log₂ n");
  c.has(`퀵 정렬 ${f(Q)}번, 힙 정렬 ${f(H)}번`, "본문"); c.ok(T(sorted, "heap").cmp > 0.9 * H, "정렬된 입력에서도 거의 줄지 않는다");
}
// 하이브리드
{
  const hy = c.fn("hybridCount"), best = (n, cc) => { const ks = AL.range(33, (i) => 2 * i), a = AL.makeArray(n, "perm", 1), cs = ks.map((k) => { const x = hy(a, k); return x.cmp + x.swaps + cc * x.calls; }); let b = 0; cs.forEach((v, i) => { if (v < cs[b]) b = i; }); return { k: ks[b], save: 1 - cs[b] / cs[0] }; };
  const r = AL.rng(13); for (let t = 0; t < 200; t++) { const a = AL.range(r.int(60), () => r.int(20)), k = r.int(12), x = hy(a, k), y = T(a, "quick", { cutoff: k }); if (x.cmp !== y.cmp || x.swaps !== y.swaps || x.out.join() !== AL.sorted(a).join()) c.ok(false, "hybridCount = sortTrace cutoff"); } c.ok(true, "hybridCount = sortTrace(cutoff)");
  const b5 = best(10000, 5), b0 = best(10000, 0), b20 = best(10000, 20), b5s = best(1000, 5);
  c.ok(b5.k >= 4 && b5.k <= 14 && b5s.k >= 4 && b5s.k <= 14, `c = 5: 가장 싼 k ${b5.k}, ${b5s.k}`); c.ok(b0.save < 0.05, `c = 0: 이득 ${b0.save.toFixed(3)}`); c.ok(b20.k > b5.k, `c = 20: k ${b20.k}`);
}
// 표
c.ok(c.html.includes(`<td class="num">${f(T(perm, "merge").cmp)}</td>`) && c.html.includes(`<td class="num">${f(T(perm, "insertion").cmp)}</td>`) && c.html.includes(`<td class="num">${f(T(perm, "heap").cmp)}</td>`), "표");
// 그림 6-5 런
{
  const a = [3, 8, 12, 15, 9, 7, 4, 5, 6, 10, 11, 14, 2, 13], runs = []; let i = 0;
  while (i < a.length) { let j = i + 1; if (j < a.length && a[j] < a[i]) { while (j < a.length && a[j] < a[j - 1]) j++; runs.push(["down", a.slice(i, j)]); } else { while (j < a.length && a[j] >= a[j - 1]) j++; runs.push(["up", a.slice(i, j)]); } i = j; }
  c.eq(runs.map((r) => r[0]), ["up", "down", "up", "up"], "오름 3 + 내림 1"); c.eq(runs[1][1], [9, 7, 4], "내림차순 런"); c.has("(9, 7, 4)", "캡션");
}
c.eq(1e6 - 1, 999999, "퀴즈 7: n − 1");
c.done();
