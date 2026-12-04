/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("hard");
const tourCount = c.fn("tourCount"), maxNWithin = c.fn("maxNWithin"), tspPoints = c.fn("tspPoints"), segCross = c.fn("segCross"), tourCrossings = c.fn("tourCrossings", ["segCross"]);
const heurTrace = c.fn("heurTrace"), mstDouble = c.fn("mstDouble"), anneal = c.fn("anneal"), onOptimalPath = c.fn("onOptimalPath");
const subsetSearch = c.fn("subsetSearch"), subsetDP = c.fn("subsetDP"), verifyCert = c.fn("verifyCert"), graphSets = c.fn("graphSets"), maxIndependent = c.fn("maxIndependent"), randGraph = c.fn("randGraph");
const fmt = (v) => v.toLocaleString("en-US"), YR = 86400 * 365.25;
const G = { n3: (n) => n ** 3, hk: (n) => n * n * 2 ** n, e2: (n) => 2 ** n, fac: (n) => AL.factorial(n) };
const slowMax = (f, B) => { let n = 0; while (f(n + 1) <= B) n++; return n; };

// 도입과 벽
c.ok(tourCount(12) === 19958400 && AL.factorial(11) / 2 === 19958400, "11!/2"); c.has("11!/2 = 19,958,400가지", "도입");
c.near(tourCount(12) / 1e9 * 1e3, 20, 0.05, "20 ms"); c.has("20 ms면 모두 따져 본다", "");
c.near(tourCount(20) / 1e9 / YR, 1.93, 0.005, "1.93년"); c.has("1.93년이다", ""); c.near(tourCount(20) / 1e16, 6.1, 0.05, "6.1×10¹⁶"); c.has("19!/2 ≈ 6.1×10¹⁶가지", "");
c.near(tourCount(20) / tourCount(12) / 1e9, 3, 0.06, "30억 배"); c.has("30억 배", "");
c.ok(AL.dur(tourCount(12) / 1e9) === "20 ms" && AL.dur(tourCount(20) / 1e9) === "1.93년", "AL.dur");
const lim = (B) => [G.n3, G.e2, G.fac, G.hk].map((f) => maxNWithin(f, B));
c.eq(lim(1e9), [1000, 29, 12, 21], "10⁹"); c.eq(lim(1e12), [10000, 39, 14, 30], "10¹²"); c.eq(lim(1e6), [100, 19, 9, 12], "10⁶");
c.has("n³ 알고리즘은 n = 1,000까지, 2ⁿ은 29까지, n!은 12까지", ""); c.has("n³은 n = 10,000까지 가지만 2ⁿ은 39, n!은 14까지", "");
c.has("전수 탐색은 n = 12까지, 헬드-카프는 n = 21까지", "");
[1e3, 1e6, 1e9, 1e12, 1e9 * 3600, 1e9 * YR].forEach((B) => [G.e2, G.fac, G.hk].forEach((f) => c.ok(maxNWithin(f, B) === slowMax(f, B), "이분 = 차례로")));
c.ok(maxNWithin(G.n3, 1e12 * YR) === Math.floor(Math.cbrt(1e12 * YR) + 1e-9) || maxNWithin(G.n3, 1e12 * YR) ** 3 <= 1e12 * YR && (maxNWithin(G.n3, 1e12 * YR) + 1) ** 3 > 1e12 * YR, "n³ 1년");
c.ok(2 ** 39 <= 1e12 && 2 ** 40 > 1e12, "39"); c.near(2 ** 39 / 1e11, 5.5, 0.05, "5.5×10¹¹"); c.near(2 ** 40 / 1e12, 1.1, 0.05, "1.1×10¹²"); c.has("2³⁹ ≈ 5.5×10¹¹ ≤ 10¹², 2⁴⁰ ≈ 1.1×10¹² > 10¹²", "");
c.near(G.hk(21) / 1e8, 9.2, 0.06, "9.2×10⁸"); c.near(G.hk(22) / 1e9, 2.0, 0.05, "2.0×10⁹"); c.has("21² × 2²¹ ≈ 9.2×10⁸ ≤ 10⁹이고 22² × 2²² ≈ 2.0×10⁹ > 10⁹", "");
c.ok(2 ** 11 * 11 === 22528, "상태 약 2만 개"); c.has("상태가 약 2만 개", ""); c.ok(2 ** 10 === 1024 && 2 ** 30 > 1e9 && 2 ** 29 < 1e9, "2¹⁰, 30비트");
// 시뮬레이터 시간 표기
c.ok(AL.dur(2 ** 20 / 1e9) === "1.05 ms" && AL.dur(2 ** 30 / 1e9) === "1.07초" && AL.dur(2 ** 40 / 1e9) === "18.3분", "2ⁿ 시간");

// 부분집합의 합
{ const nums = [27, 18, 41, 9, 33, 14, 22, 36, 11, 25], r = subsetSearch(nums, 100), pick = AL.range(10).filter((i) => (r.mask >> i) & 1);
  c.ok(r.mask === 39 && r.tried === 40 && r.total === 1024, "40번째"); c.eq(pick.map((i) => nums[i]), [27, 18, 41, 14], "증거");
  c.has("27, 18, 41, 9, 33, 14, 22, 36, 11, 25", ""); c.has("{27, 18, 41, 14}라고", ""); c.has("부분집합 1,024개", ""); c.has("40번째에 나온다", "");
  const v = verifyCert(nums, 100, pick); c.ok(v.ok && v.sum === 100 && v.steps === 5, "덧셈 4번과 비교 1번"); c.has("덧셈 4번과 비교 1번", "");
  c.ok(subsetDP(nums, 100).ok && subsetDP(nums, 100).cells === 1010, "DP 칸"); }
{ const r = AL.rng(9);
  for (let k = 0; k < 300; k++) { const n = 1 + r.int(12), nums = AL.range(n, () => 1 + r.int(30)), T = r.int(120);
    let first = -1; for (let m = 0; m < 2 ** n && first < 0; m++) if (AL.sum(AL.range(n).filter((i) => (m >> i) & 1).map((i) => nums[i])) === T) first = m;
    const s = subsetSearch(nums, T); c.ok(s.mask === first && s.tried === (first < 0 ? 2 ** n : first + 1), "전수 탐색 = 정의");
    c.ok(subsetDP(nums, T).ok === (first >= 0), "DP = 전수 탐색");
    const ch = AL.range(n).filter(() => r() < 0.5); c.ok(verifyCert(nums, T, ch).ok === (AL.sum(ch.map((i) => nums[i])) === T), "검증"); } }

// 환원: 독립 집합 ↔ 덮개 ↔ 여그래프의 클리크
{ for (let sd = 1; sd <= 60; sd++) { const n = 7, E = randGraph(n, sd, 0.4), adj = (u, v) => E.some(([a, b]) => (a === u && b === v) || (a === v && b === u));
    let bestSize = 0;
    for (let m = 0; m < 128; m++) { const S = AL.range(n).filter((v) => (m >> v) & 1), g = graphSets(n, E, S);
      let ind = true, cov = true, cli = true;
      for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) { const iu = S.includes(u), iv = S.includes(v);
        if (adj(u, v) && iu && iv) ind = false; if (adj(u, v) && iu && iv) cov = false; if (iu && iv && adj(u, v)) cli = false; }
      c.ok(g.indep === ind && g.cover === cov && g.clique === cli && g.indep === g.cover && g.cover === g.clique && g.coverSize === n - S.length, "세 판정");
      if (ind) bestSize = Math.max(bestSize, S.length); }
    const b = maxIndependent(n, E); c.ok(b.length === bestSize && graphSets(n, E, b).indep, "가장 큰 독립 집합"); } }
c.has("2⁷ = 128개", ""); c.has("크기 7 − 3 = 4의 정점 덮개", "");

// 헬드-카프 재확인과 연습 판정
{ const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).map((p) => [x].concat(p))));
  for (let sd = 1; sd <= 12; sd++) { const n = 5 + (sd % 4), p = tspPoints(n, sd + 100), hk = AL.heldKarp(p);
    const brute = Math.min(...perms(AL.range(n - 1, (i) => i + 1)).map((q) => AL.tourLength(p, [0].concat(q)))); c.near(hk.length, brute, 1e-9, "헬드-카프 = 전수");
    c.ok(tourCrossings(p, hk.tour).length === 0, "최적 순회는 엇갈리지 않는다");
    const rev = [hk.tour[0]].concat(hk.tour.slice(1).reverse());
    for (let k = 1; k <= n; k++) { c.ok(onOptimalPath(hk.tour, hk.tour.slice(0, k)) && onOptimalPath(hk.tour, rev.slice(0, k)), "접두사 ok"); }
    if (n >= 4) { const bad = [0, hk.tour[2]]; c.ok(onOptimalPath(hk.tour, bad) === (hk.tour[2] === rev[1]), "벗어남 판정"); } } }
c.ok(segCross([0, 0], [2, 2], [0, 2], [2, 0]) && !segCross([0, 0], [1, 0], [0, 1], [1, 1]), "segCross");
{ for (let sd = 1; sd <= 30; sd++) { const p = tspPoints(8 + (sd % 5), sd); c.ok(p.every((a, i) => a[0] >= 6 && a[0] <= 144 && a[1] >= 6 && a[1] <= 94 && p.every((b, j) => i === j || Math.hypot(a[0] - b[0], a[1] - b[1]) >= 11)), "점 간격"); } }

// MST 두 번 돌기
{ const P = [[1, 3], [3, 1], [4, 4], [6, 2], [8, 4], [2, 6], [7, 6]], m = mstDouble(P), hk = AL.heldKarp(P), L = "ABCDEFG";
  c.near(m.mstW, 16.71, 0.005, "w(T)"); c.near(m.walkLen, 33.42, 0.005, "W"); c.near(m.walkLen, 2 * m.mstW, 1e-9, "W = 2w(T)"); c.near(m.tourLen, 22.05, 0.005, "H"); c.near(hk.length, 20.65, 0.005, "최적"); c.near(m.tourLen / hk.length, 1.07, 0.005, "1.07");
  c.has("MST 무게는 16.71, 두 번 도는 걸음은 33.42이고, 지름길로 줄인 순회는 22.05다. 최적은 20.65이므로 실제 비율은 약 1.07", "그림");
  c.ok(m.walk.map((i) => L[i]).join("") === "ABACDEGEDCFCA" && m.tour.map((i) => L[i]).join("") === "ABCDEGF", "W, H");
  c.ok(c.html.includes("W: A→B→A→C→D→E→G→E→D→C→F→C→A") && c.html.includes("최적: 20.65"), "그림 글자"); }
{ for (let sd = 1; sd <= 80; sd++) { const n = 4 + (sd % 9), p = tspPoints(n, sd + 200), m = mstDouble(p), hk = AL.heldKarp(p);
    const E = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) E.push([i, j, Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1])]);
    c.near(m.mstW, AL.prim({ n, edges: E }).weight, 1e-9, "크루스칼 = 프림"); c.ok(m.mstW <= hk.length + 1e-9 && m.tourLen <= m.walkLen + 1e-9 && m.tourLen <= 2 * hk.length + 1e-9, "w(T) ≤ OPT, H ≤ W ≤ 2·OPT");
    c.ok(m.walk.length === 2 * n - 1 && m.tour.length === n && new Set(m.tour).size === n && m.tour[0] === 0, "걸음과 순회의 모양"); } }

// 무작위 사례 200개
{ const st = (n) => { const nn = [], two = [], md = []; let opt = 0;
    for (let sd = 1; sd <= 200; sd++) { const p = tspPoints(n, sd), h = AL.heldKarp(p).length, t = AL.nearestNeighbor(p, 0), b = AL.twoOpt(p, t).history.slice(-1)[0] / h;
      nn.push(AL.tourLength(p, t) / h); two.push(b); md.push(mstDouble(p).tourLen / h); if (b < 1 + 1e-9) opt++; }
    return { nn: AL.mean(nn), nnMax: Math.max(...nn), two: AL.mean(two), twoMax: Math.max(...two), opt, md: AL.mean(md), mdMax: Math.max(...md) }; };
  const s = st(12);
  c.near(s.nn, 1.128, 5e-4, "NN 평균"); c.near(s.nnMax, 1.419, 5e-4, "NN 최대"); c.near(s.two, 1.009, 5e-4, "2-opt 평균"); c.near(s.twoMax, 1.123, 5e-4, "2-opt 최대"); c.ok(s.opt === 131, "131개"); c.near(s.md, 1.204, 5e-4, "MST 평균"); c.near(s.mdMax, 1.463, 5e-4, "MST 최대");
  c.has("평균 최적의 1.128배, 가장 나쁠 때 1.419배", ""); c.has("평균이 최적의 1.009배로 줄고, 131개(65.5%)", ""); c.has("가장 나쁜 사례는 1.123배", ""); c.has("평균 최적의 1.204배, 가장 나쁠 때 1.463배", "");
  c.has("200개 중 131개(65.5%)", ""); c.has("최적보다 12.3% 길었다", ""); }

// heurTrace = AL.nearestNeighbor + AL.twoOpt
{ for (let sd = 1; sd <= 60; sd++) { const p = tspPoints(5 + (sd % 8), sd), fr = heurTrace(p), nn = AL.nearestNeighbor(p, 0), two = AL.twoOpt(p, nn);
    const close = fr.find((f) => f.phase === "close"), last = fr[fr.length - 1];
    c.eq(close.tour, nn, "NN 같음"); c.eq(last.tour, two.tour, "2-opt 같음"); c.ok(last.moves === two.moves && fr.filter((f) => f.phase === "2opt").length === two.moves, "바꾸기 수");
    c.ok(tourCrossings(p, last.tour).length === 0, "2-opt 뒤 엇갈림 없음");
    fr.filter((f) => f.phase === "2opt").forEach((f, i) => c.near(f.len, two.history[i], 1e-9, "길이 기록")); } }
{ const p = tspPoints(12, 1), fr = heurTrace(p); c.ok(fr.length === 19 && fr[fr.length - 1].moves === 5, "19프레임, 5번"); c.near(fr.find((f) => f.phase === "close").len, 417.3, 0.05, "NN 417.3"); c.near(fr[fr.length - 1].len, AL.heldKarp(p).length, 1e-9, "시드 1은 최적"); }

// 담금질
{ const p = tspPoints(40, 1), t = AL.nearestNeighbor(p, 0), two = AL.twoOpt(p, t).history.slice(-1)[0];
  c.near(AL.tourLength(p, t), 782.3, 0.05, "NN 782.3"); c.near(two, 688.9, 0.05, "2-opt 688.9"); c.has("최근접 이웃은 782.3, 그 뒤 2-opt는 688.9였다", "");
  const a5 = anneal(p, 5, 100000, 1), a0 = anneal(p, 0, 100000, 1);
  c.near(a5.best, 644.9, 0.05, "644.9"); c.near(a0.best, 655.9, 0.05, "655.9"); c.ok(a0.worse === 0 && a5.worse === 127, "나쁜 이동 0, 127"); c.near(1 - a5.best / two, 0.064, 5e-4, "6.4%");
  c.has("644.9로 2-opt보다 6.4% 짧다", ""); c.has("온도를 0으로 두면 655.9다", "");
  c.near(AL.tourLength(p, a5.bestTour), a5.best, 1e-9, "최선 순회 길이"); c.ok(new Set(a5.bestTour).size === 40, "순회는 순열");
  c.ok(a5.hist.length === 101 && a5.hist.every((h, i) => !i || h.best <= a5.hist[i - 1].best + 1e-9), "최선은 줄기만");
  c.near(a5.hist[100].T, 5 * 0.001, 1e-12, "마지막 온도 1/1000");
  const r = AL.range(10, (i) => { const q = tspPoints(40, i + 1), tt = AL.nearestNeighbor(q, 0); return anneal(q, 5, 100000, i + 1).best / AL.twoOpt(q, tt).history.slice(-1)[0]; });
  c.near(1 - AL.mean(r), 0.028, 5e-4, "시드 10개 2.8%"); c.has("2-opt보다 약 2.8% 짧다", ""); }
// 퀴즈
c.ok(30 * 2 === 60, "MST 30 → 60"); c.has("30 ≤ OPT이고 H ≤ 60이다", "");
c.done();
