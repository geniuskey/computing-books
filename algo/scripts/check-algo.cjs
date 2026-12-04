/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* js/algo.js 검사: 교과서 예제의 알려진 답, 느린 정의대로의 구현(전수 탐색)과의 비교, 무작위 불변식. */
const assert = require("node:assert/strict");
const AL = require("./lib/algo.cjs");
let n = 0;
const ok = (c, m) => { assert(c, m); n++; };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };

/* 난수: 같은 시드 같은 값, 범위 */
{ const a = AL.rng(3), b = AL.rng(3); eq(AL.range(5, () => a()), AL.range(5, () => b()), "rng 재현");
  const r = AL.rng(1), xs = AL.range(20000, () => r()); ok(xs.every((x) => x >= 0 && x < 1) && Math.abs(AL.mean(xs) - 0.5) < 0.01, "rng 균등");
  const r2 = AL.rng(2); ok(AL.range(1000, () => r2.int(7)).every((v) => Number.isInteger(v) && v >= 0 && v < 7), "r.int"); }

/* 표기 */
eq(AL.big(1234), "1,234", "big"); eq(AL.big(3.2e15), "3.2×10¹⁵", "big 지수"); eq(AL.big(Infinity), "∞", "big ∞");
eq(AL.sup(-12), "⁻¹²", "sup"); eq(AL.dur(0.25), "250 ms", "dur ms"); eq(AL.dur(7200), "2시간", "dur 시간");
ok(Math.abs(AL.log2(1024) - 10) < 1e-12, "log2"); eq(AL.factorial(10), 3628800, "10!"); eq(AL.binom(10, 3), 120, "C(10,3)");

/* 배열 만들기 */
for (const kind of ["random", "perm", "sorted", "reversed", "nearly", "few", "organ", "sawtooth"]) for (const len of [0, 1, 2, 7, 64]) {
  const a = AL.makeArray(len, kind, 5); ok(a.length === len && a.every((v) => Number.isFinite(v)), `makeArray ${kind} ${len}`);
}
eq(AL.makeArray(5, "perm", 9).slice().sort((x, y) => x - y), [1, 2, 3, 4, 5], "perm");
eq(AL.makeArray(4, "reversed"), [4, 3, 2, 1], "reversed");

/* 역순쌍: 전수 */
const brutInv = (a) => { let c = 0; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) c++; return c; };
for (let s = 1; s <= 40; s++) { const a = AL.makeArray(1 + (s % 25), "random", s, { max: 6 }); eq(AL.inversions(a), brutInv(a), "inversions " + s); }

/* 정렬: 모든 알고리즘이 정렬하고, 기록을 다시 적용하면 같은 결과 */
const ALGOS = ["selection", "insertion", "bubble", "shell", "merge", "quick", "heap", "counting", "radix"];
for (let s = 1; s <= 30; s++) for (const kind of ["random", "sorted", "reversed", "few", "nearly", "organ"]) {
  const a = AL.makeArray(1 + ((s * 7) % 40), kind, s, { max: 30 }), want = a.slice().sort((x, y) => x - y);
  for (const algo of ALGOS) {
    const opts = algo === "quick" ? { pivot: ["last", "first", "middle", "random", "median3"][s % 5], scheme: s % 2 ? "lomuto" : "hoare", seed: s, cutoff: s % 3 ? 0 : 4 } : algo === "merge" ? { cutoff: s % 3 ? 0 : 4 } : algo === "shell" ? { gaps: ["shell", "knuth", "ciura"][s % 3] } : {};
    const t = AL.sortTrace(a, algo, opts);
    eq(t.out, want, `${algo} ${kind} ${s}`);
    eq(AL.replay(a, t.ops, t.ops.length).a, want, `${algo} replay ${kind} ${s}`);
    ok(t.ops.filter((o) => o[0] === "c").length === t.cmp, `${algo} cmp 기록`);
  }
}
/* 알려진 횟수 */
{ const a = AL.makeArray(10, "reversed");
  eq(AL.sortTrace(a, "selection").cmp, 45, "선택 정렬 비교는 항상 n(n−1)/2");
  eq(AL.sortTrace(AL.makeArray(10, "sorted"), "selection").cmp, 45, "선택 정렬 비교(정렬된 입력)");
  eq(AL.sortTrace(a, "insertion").swaps, 45, "삽입 정렬 교환 = 역순쌍(역순)");
  eq(AL.sortTrace(AL.makeArray(10, "sorted"), "insertion").cmp, 9, "삽입 정렬 정렬된 입력 n−1번 비교");
  eq(AL.sortTrace(AL.makeArray(10, "sorted"), "bubble").cmp, 9, "조기 종료 버블 정렬");
  eq(AL.sortTrace(AL.makeArray(10, "sorted"), "bubble", { early: false }).cmp, 45, "조기 종료 없는 버블 정렬");
  const qs = AL.sortTrace(AL.makeArray(20, "sorted"), "quick", { pivot: "last" }); eq(qs.cmp, 190, "정렬된 입력 + 마지막 피벗 퀵 정렬 = n(n−1)/2"); eq(qs.maxDepth, 19, "그때 재귀 깊이 n−1");
  for (let s = 1; s <= 20; s++) { const b = AL.makeArray(25, "random", s); eq(AL.sortTrace(b, "insertion").swaps, AL.inversions(b), "삽입 정렬 교환 = 역순쌍 " + s); }
  // 병합 정렬 비교 수의 최악: n⌈lg n⌉ − 2^⌈lg n⌉ + 1
  for (const m of [1, 2, 3, 5, 8, 13, 16, 31]) { let worst = 0; for (let s = 1; s <= 60; s++) worst = Math.max(worst, AL.sortTrace(AL.makeArray(m, "perm", s), "merge").cmp); const L = Math.ceil(AL.log2(m)); ok(worst <= m * L - Math.pow(2, L) + 1, "병합 정렬 비교 상한 " + m); }
}
/* 안정성: 병합·삽입·버블·계수·기수는 안정, 선택·힙·퀵은 아닐 수 있다 */
{ const r = AL.rng(4), items = AL.range(40, (i) => ({ v: 1 + r.int(5), id: i }));
  const stable = (out) => out.every((x, i) => i === 0 || out[i - 1].v < x.v || out[i - 1].id < x.id);
  for (const algo of ["merge", "insertion", "bubble", "counting", "radix"]) ok(stable(AL.sortTrace(items, algo).out), algo + "는 안정");
  ok(["selection", "heap", "quick"].some((algo) => !stable(AL.sortTrace(items, algo).out)), "불안정한 정렬이 있다"); }
eq(AL.shellGaps(100, "knuth"), [40, 13, 4, 1], "knuth 간격"); eq(AL.shellGaps(16, "shell"), [8, 4, 2, 1], "shell 간격"); eq(AL.shellGaps(60, "ciura"), [57, 23, 10, 4, 1], "ciura 간격");

/* 이분 탐색: 선형 탐색과 비교 */
for (let s = 1; s <= 60; s++) {
  const a = AL.sorted(AL.makeArray(s % 17, "random", s, { max: 9 }));
  for (let x = 0; x <= 10; x++) {
    const lb = a.findIndex((v) => v >= x), ub = a.findIndex((v) => v > x);
    eq(AL.lowerBound(a, x).idx, lb < 0 ? a.length : lb, "lower_bound"); eq(AL.lowerBound(a, x, true).idx, ub < 0 ? a.length : ub, "upper_bound");
    ok(AL.lowerBound(a, x).steps.length <= Math.ceil(AL.log2(a.length + 1)), "이분 탐색 단계 ≤ ⌈log₂(n+1)⌉");
  }
}

/* 우선순위 큐 */
{ const r = AL.rng(8), q = AL.PQ(), xs = AL.range(300, () => r.int(100)); xs.forEach((x) => q.push(x));
  const out = []; while (q.size()) out.push(q.pop()); eq(out, AL.sorted(xs), "PQ 오름차순"); eq(q.pop(), undefined, "빈 PQ");
  const mx = AL.PQ((x, y) => y - x); [3, 9, 1].forEach((x) => mx.push(x)); eq(mx.peek(), 9, "최대 힙"); }

/* 서로소 집합: 단순 구현과 비교 */
for (const rank of [true, false]) for (const compress of [true, false]) {
  const r = AL.rng(11), uf = AL.UF(30, { rank, compress }), lab = AL.range(30);
  for (let k = 0; k < 80; k++) {
    const x = r.int(30), y = r.int(30), joined = uf.union(x, y), was = lab[x] !== lab[y];
    eq(joined, was, "UF union 결과"); if (was) { const a = lab[x], b = lab[y]; lab.forEach((v, i) => { if (v === a) lab[i] = b; }); }
    const u = r.int(30), v = r.int(30); eq(uf.same(u, v), lab[u] === lab[v], "UF same");
  }
  eq(uf.sets(), new Set(lab).size, "UF 집합 수");
}

/* 그래프 */
const brutDist = (g, s) => { // 벨만-포드를 정의대로
  const d = new Array(g.n).fill(Infinity); d[s] = 0;
  for (let k = 0; k < g.n; k++) g.edges.forEach(([u, v, w]) => { if (d[u] + w < d[v]) d[v] = d[u] + w; if (!g.directed && d[v] + w < d[u]) d[u] = d[v] + w; });
  return d;
};
for (let s = 1; s <= 25; s++) {
  const g = AL.geoGraph(6 + (s % 15), s, { k: 2 + (s % 3) });
  ok(g.xy.length === g.n && g.edges.every(([u, v, w]) => u < v && w >= 1 && Number.isInteger(w)), "geoGraph 형식");
  eq(AL.bfs(g, 0).dist.every((d) => d < Infinity), true, "geoGraph는 연결");
  const dj = AL.dijkstra(g, 0), bf = AL.bellmanFord(g, 0), fw = AL.floyd(g), want = brutDist(g, 0);
  eq(dj.dist, want, "dijkstra"); eq(bf.dist, want, "bellman-ford"); eq(fw.dist[0], want, "floyd"); ok(!bf.negCycle, "음수 사이클 없음");
  const t = g.n - 1, p = AL.path(dj.parent, t);
  ok(p[0] === 0 && p[p.length - 1] === t, "경로 복원 양 끝");
  ok(Math.abs(AL.sum(p.slice(1).map((v, i) => Math.min(...g.edges.filter(([a, b]) => (a === p[i] && b === v) || (b === p[i] && a === v)).map((e) => e[2])))) - want[t]) < 1e-9, "경로 길이 = 거리");
  const dt = AL.dijkstra(g, 0, { target: t }); eq(dt.dist[t], want[t], "target에서 멈춰도 거리 같음"); ok(dt.settled.length <= dj.settled.length, "일찍 멈춤");
  // BFS 거리 = 가중치 1로 둔 최단 거리
  const g1 = { n: g.n, edges: g.edges.map(([u, v]) => [u, v, 1]) }; eq(AL.bfs(g1, 0).dist, brutDist(g1, 0), "BFS 거리");
  // MST: 크루스칼 = 프림, 전수(작은 그래프)
  const k = AL.kruskal(g), pr = AL.prim(g, 0); eq(k.weight, pr.weight, "kruskal = prim"); eq(k.edges.length, g.n - 1, "MST 간선 수");
  if (g.edges.length <= 16) { // 모든 간선 부분집합 중 신장 트리의 최소 무게
    let best = Infinity; const E = g.edges.length;
    for (let m = 0; m < 1 << E; m++) { let c = 0, w = 0; for (let i = 0; i < E; i++) if (m & (1 << i)) { c++; w += g.edges[i][2]; } if (c !== g.n - 1 || w >= best) continue; const uf = AL.UF(g.n); let okT = true; for (let i = 0; i < E; i++) if (m & (1 << i) && !uf.union(g.edges[i][0], g.edges[i][1])) okT = false; if (okT) best = w; }
    eq(k.weight, best, "MST 전수 " + s);
  }
}
/* DFS: 방향 그래프의 뒤로 가는 간선 ⇔ 사이클, 위상 정렬, SCC */
for (let s = 1; s <= 40; s++) {
  const r = AL.rng(s), nn = 3 + r.int(8), edges = [];
  for (let u = 0; u < nn; u++) for (let v = 0; v < nn; v++) if (u !== v && r() < 0.22) edges.push([u, v]);
  const g = { n: nn, edges, directed: true };
  const reach = AL.range(nn, (u) => { const seen = new Set([u]), st = [u]; while (st.length) { const x = st.pop(); edges.forEach(([a, b]) => { if (a === x && !seen.has(b)) { seen.add(b); st.push(b); } }); } return seen; });
  const cyclic = edges.some(([u, v]) => reach[v].has(u));
  const d = AL.dfs(g, 0, { all: true }); eq(d.back.length > 0, cyclic, "DFS 뒤로 가는 간선 ⇔ 사이클");
  ok(d.order.length === nn && d.pre.every((x) => x >= 0) && d.post.every((x) => x >= 0), "DFS가 모두 방문");
  const tp = AL.topo(g); eq(tp.ok, !cyclic, "위상 정렬 가능 ⇔ DAG");
  if (tp.ok) { const pos = new Array(nn); tp.order.forEach((v, i) => (pos[v] = i)); ok(edges.every(([u, v]) => pos[u] < pos[v]), "위상 순서"); }
  const sc = AL.scc(g);
  for (let u = 0; u < nn; u++) for (let v = 0; v < nn; v++) eq(sc.comp[u] === sc.comp[v], reach[u].has(v) && reach[v].has(u), "SCC 정의");
  eq(sc.count, new Set(sc.comp).size, "SCC 개수");
}
/* 벨만-포드 음수 사이클 */
{ const g = { n: 4, directed: true, edges: [[0, 1, 1], [1, 2, -1], [2, 3, -1], [3, 1, 1]] }; const b = AL.bellmanFord(g, 0); ok(b.negCycle && b.cycle.length === 3 && new Set(b.cycle).size === 3, "음수 사이클 찾기");
  const g2 = { n: 3, directed: true, edges: [[0, 1, 4], [0, 2, 5], [2, 1, -3]] }; eq(AL.bellmanFord(g2, 0).dist, [0, 2, 5], "음수 간선, 사이클 없음"); eq(AL.dijkstra(g2, 0).dist[1], 4, "다익스트라는 음수 간선에서 틀린다(교과서 반례)"); ok(AL.floyd(g2).dist[0][1] === 2 && !AL.floyd(g2).negCycle, "floyd 음수 간선"); }
/* 교과서 다익스트라 예(CLRS 그림 24.6) s=0 t=1 x=2 y=3 z=4 */
{ const g = { n: 5, directed: true, edges: [[0, 1, 10], [0, 3, 5], [1, 2, 1], [1, 3, 2], [3, 1, 3], [3, 2, 9], [3, 4, 2], [2, 4, 4], [4, 2, 6], [4, 0, 7]] };
  eq(AL.dijkstra(g, 0).dist, [0, 8, 9, 5, 7], "CLRS 24.6"); eq(AL.dijkstra(g, 0).settled, [0, 3, 4, 1, 2], "확정 순서"); }

/* 최대 흐름: 최소 컷 전수와 비교, CLRS 26.1 예 = 23 */
{ const E = [[0, 1, 16], [0, 2, 13], [1, 3, 12], [2, 1, 4], [2, 4, 14], [3, 2, 9], [3, 5, 20], [4, 3, 7], [4, 5, 4]];
  eq(AL.maxflow(6, E, 0, 5).flow, 23, "CLRS 26.1"); eq(AL.maxflow(6, E, 0, 5, { method: "dfs" }).flow, 23, "DFS 경로로도 23");
  const mf = AL.maxflow(6, E, 0, 5); eq(AL.sum(mf.cutEdges.map((i) => E[i][2])), 23, "컷 용량 = 흐름"); }
for (let s = 1; s <= 30; s++) {
  const r = AL.rng(100 + s), nn = 4 + r.int(4), E = [];
  for (let u = 0; u < nn; u++) for (let v = 0; v < nn; v++) if (u !== v && v !== 0 && u !== nn - 1 && r() < 0.4) E.push([u, v, 1 + r.int(9)]);
  let best = Infinity; // s=0, t=nn-1, 모든 컷
  for (let m = 0; m < 1 << nn; m++) { if (!(m & 1) || m & (1 << (nn - 1))) continue; best = Math.min(best, AL.sum(E.filter(([u, v]) => m & (1 << u) && !(m & (1 << v))).map((e) => e[2]))); }
  const f = AL.maxflow(nn, E, 0, nn - 1);
  eq(f.flow, best, "최대 흐름 = 최소 컷 " + s);
  ok(f.flowOn.every((x, i) => x >= 0 && x <= E[i][2]), "용량 제한");
  for (let v = 1; v < nn - 1; v++) eq(AL.sum(f.flowOn.filter((x, i) => E[i][1] === v)), AL.sum(f.flowOn.filter((x, i) => E[i][0] === v)), "흐름 보존");
}

/* 동적 계획법 */
{ eq(AL.lcs("ABCBDAB", "BDCABA").len, 4, "LCS 교과서 예"); const l = AL.lcs("ABCBDAB", "BDCABA").seq; ok(l.length === 4, "LCS 문자열");
  const isSub = (s, t) => { let i = 0; for (const c of t) if (c === s[i]) i++; return i === s.length; }; ok(isSub(l, "ABCBDAB") && isSub(l, "BDCABA"), "LCS는 공통 부분 수열");
  eq(AL.editDistance("kitten", "sitting").d, 3, "kitten→sitting"); eq(AL.editDistance("", "abc").d, 3, "빈 문자열"); eq(AL.editDistance("intention", "execution").d, 5, "intention→execution");
  eq(AL.editDistance("intention", "execution", { sub: 2 }).d, 8, "대체 비용 2");
  const ed = AL.editDistance("sunday", "saturday"); eq(ed.d, 3, "sunday"); let src = ""; ed.ops.forEach(([op, x, y]) => { if (op === "keep") src += x; else if (op === "sub") src += y; else if (op === "ins") src += x; }); eq(src, "saturday", "편집 연산 재생");
  const items = [{ w: 1, v: 1 }, { w: 3, v: 4 }, { w: 4, v: 5 }, { w: 5, v: 7 }]; const ks = AL.knapsack(items, 7); eq(ks.best, 9, "배낭 7"); eq(AL.sum(ks.chosen.map((i) => items[i].v)), 9, "배낭 선택 값"); ok(AL.sum(ks.chosen.map((i) => items[i].w)) <= 7, "배낭 무게");
  for (let s = 1; s <= 20; s++) { const r = AL.rng(s), its = AL.range(1 + r.int(9), () => ({ w: 1 + r.int(8), v: 1 + r.int(20) })), W = r.int(20); let best = 0; for (let m = 0; m < 1 << its.length; m++) { let w = 0, v = 0; its.forEach((it, i) => { if (m & (1 << i)) { w += it.w; v += it.v; } }); if (w <= W) best = Math.max(best, v); } eq(AL.knapsack(its, W).best, best, "배낭 전수 " + s); }
  eq(AL.coinChange([1, 3, 4], 6).min, 2, "동전 1,3,4로 6"); eq(AL.coinChange([1, 2, 5], 5).ways, 4, "1,2,5로 5 만드는 방법 4"); eq(AL.coinChange([2], 3).min, Infinity, "못 만듦");
  eq(AL.coinChange([1, 5, 10, 25], 30).used.length, 2, "30센트 = 동전 2개");
  eq(AL.lis([10, 9, 2, 5, 3, 7, 101, 18]).len, 4, "LIS 예");
  for (let s = 1; s <= 20; s++) { const a = AL.makeArray(1 + (s % 12), "random", s, { max: 8 }); let best = 0; for (let m = 1; m < 1 << a.length; m++) { const sub = a.filter((x, i) => m & (1 << i)); if (sub.every((x, i) => i === 0 || sub[i - 1] < x)) best = Math.max(best, sub.length); } const L = AL.lis(a); eq(L.len, best, "LIS 전수 " + s); ok(L.seq.length === best && L.seq.every((x, i) => i === 0 || L.seq[i - 1] < x), "LIS 수열"); } }

/* 문자열 */
eq(AL.kmpFail("ABABACA"), [0, 0, 1, 2, 3, 0, 1], "KMP 실패 함수 교과서 예"); eq(AL.kmpFail("AAAA"), [0, 1, 2, 3], "AAAA");
for (let s = 1; s <= 60; s++) {
  const r = AL.rng(s), alpha = "ab" + (s % 3 ? "" : "c"), t = AL.range(5 + r.int(40), () => alpha[r.int(alpha.length)]).join(""), p = AL.range(1 + r.int(4), () => alpha[r.int(alpha.length)]).join("");
  const want = AL.range(Math.max(0, t.length - p.length + 1)).filter((i) => t.startsWith(p, i));
  eq(AL.naiveSearch(t, p).matches, want, "단순 탐색"); eq(AL.kmpSearch(t, p).matches, want, "KMP"); eq(AL.rabinKarp(t, p, { mod: 13 }).matches, want, "라빈-카프");
  ok(AL.kmpSearch(t, p).cmp <= 2 * t.length, "KMP 비교 ≤ 2n");
}
{ const t = "a".repeat(30), p = "a".repeat(5) + "b"; ok(AL.naiveSearch(t, p).cmp === 25 * 6, "단순 탐색 최악"); }

/* 허프만: 교과서 예(CLRS 16.3) a45 b13 c12 d16 e9 f5 → 224비트 */
{ const h = AL.huffman({ a: 45, b: 13, c: 12, d: 16, e: 9, f: 5 }); eq(h.bits, 224, "허프만 224"); eq(h.codes.a.length, 1, "a는 1비트");
  const codes = Object.values(h.codes); ok(codes.every((c, i) => codes.every((d, j) => i === j || !d.startsWith(c))), "접두사 부호"); }

/* 외판원: 헬드-카프 = 전수, 2-opt는 최근접 이웃보다 길지 않다 */
const perms = (arr) => arr.length <= 1 ? [arr] : arr.flatMap((x, i) => perms(arr.slice(0, i).concat(arr.slice(i + 1))).map((p) => [x].concat(p)));
for (let s = 1; s <= 8; s++) {
  const r = AL.rng(s), pts = AL.range(4 + (s % 4), () => [r(), r()]);
  const brute = Math.min(...perms(AL.range(pts.length - 1, (i) => i + 1)).map((p) => AL.tourLength(pts, [0].concat(p))));
  const hk = AL.heldKarp(pts); ok(Math.abs(hk.length - brute) < 1e-9, "헬드-카프 = 전수"); ok(Math.abs(AL.tourLength(pts, hk.tour) - hk.length) < 1e-9 && new Set(hk.tour).size === pts.length, "헬드-카프 경로");
  const nn = AL.nearestNeighbor(pts), two = AL.twoOpt(pts, nn); ok(AL.tourLength(pts, two.tour) <= AL.tourLength(pts, nn) + 1e-12 && AL.tourLength(pts, two.tour) >= brute - 1e-9, "2-opt");
}

/* 트리 배치: x는 중위 순서 */
{ const t = { k: 4, l: { k: 2, l: { k: 1 }, r: { k: 3 } }, r: { k: 6, r: { k: 7 } } }; const L = AL.layoutBinary(t); eq(L.slice().sort((a, b) => a.x - b.x).map((s) => s.node.k), [1, 2, 3, 4, 6, 7], "중위 순서"); eq(L[0].y, 0, "루트 깊이"); eq(AL.layoutBinary(null), [], "빈 트리"); }

console.log(`algo: ${n} checks passed`);
