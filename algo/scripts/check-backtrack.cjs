/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("backtrack");
const fmt = (v) => v.toLocaleString("en-US");
const queensRun = c.fn("queensRun"), queensBrute = c.fn("queensBrute"), queensPerm = c.fn("queensPermNodes");
const queensConflict = c.fn("queensConflict"), queensComplete = c.fn("queensComplete", ["queensConflict"]), blocked = c.fn("queensBlockedRow", ["queensConflict"]), puzzle = c.fn("queensPuzzle", ["queensConflict", "queensComplete"]);
const subsetRun = c.fn("subsetRun"), genRun = c.fn("genRun"), sudoku = c.fn("sudokuSolve"), fracBound = c.fn("fracBound"), knapBnb = c.fn("knapBnb", ["fracBound"]), knapItems = c.fn("knapItems");

// 들어가며: 8-퀸의 숫자
c.eq(AL.binom(64, 8), 4426165368, "C(64, 8)"); c.has("4,426,165,368가지", "본문");
c.has("8⁸ = 16,777,216가지", "8^8");
const q8 = queensRun(8, false, false), q8f = queensRun(8, true, false);
c.ok(q8.nodes === 2057 && q8.sols === 92 && q8.tries === 15720, "8-퀸 노드·해·검사");
c.has("2,057개만 거치고 92개의 해", "도입"); c.has("노드 2,057개를 방문하고, 칸을 검사하는 일(if 한 번)을 15,720번", "본문");
c.eq(queensBrute(8), 19173961, "전수"); c.has("1 + 8 + 8² + … + 8⁸ = 19,173,961개", "전수 식"); c.has(`약 ${fmt(Math.round(19173961 / 2057 / 100) * 100)}배`, "약 9,300배");
c.ok(q8f.nodes === 114 && q8f.first.join(", ") === "0, 4, 7, 5, 2, 6, 1, 3", "첫 해"); c.has("노드 114개 만에 (0, 4, 7, 5, 2, 6, 1, 3)", "첫 해 본문");
c.eq(queensPerm(8), 109601, "순열만"); c.has("= 109,601개", "예측 해설");
c.ok(Math.round(19173961 / 109601) === 175 && Math.round(109601 / 2057) === 53, "175배·53배"); c.has("약 175배", ""); c.has("약 53배", "");
// 전수 탐색을 독립적으로: 8^k 노드를 직접 세지 않고, n ≤ 6에서 열거해 공식과 비교
for (let n = 4; n <= 6; n++) {
  let nodes = 0, sols = 0, firstNodes = null; const q = [];
  const go = (r) => { nodes++; if (r === n) { const ok = q.every((a, i) => q.every((b, j) => i >= j || (a !== b && Math.abs(a - b) !== j - i))); if (ok) { sols++; if (firstNodes == null) firstNodes = nodes; } return; } for (let x = 0; x < n; x++) { q.push(x); go(r + 1); q.pop(); } };
  go(0);
  const r = queensRun(n, false, false), f = queensRun(n, true, false);
  c.ok(nodes === queensBrute(n) && sols === r.sols && firstNodes === queensBrute(n, f.first), `전수 공식 n = ${n}`);
  // 백트래킹 노드 = 충돌 없는 부분 배치의 개수(루트 포함)
  let partial = 0; const p = []; const cnt = (rr) => { partial++; if (rr === n) return; for (let x = 0; x < n; x++) if (p.every((a, i) => a !== x && Math.abs(a - x) !== rr - i)) { p.push(x); cnt(rr + 1); p.pop(); } };
  cnt(0); c.ok(partial === r.nodes, `백트래킹 노드 정의 n = ${n}`);
}
// 표
[[4, 17, 2], [5, 54, 10], [6, 153, 4], [7, 552, 40], [8, 2057, 92], [9, 8394, 352], [10, 35539, 724], [11, 166926, 2680], [12, 856189, 14200]].forEach(([n, nodes, sols]) => {
  const r = queensRun(n, false, false); c.ok(r.nodes === nodes && r.sols === sols, `표 n = ${n}`);
  c.ok(c.html.includes(`<td class="num">${fmt(queensBrute(n))}</td><td class="num">${fmt(queensPerm(n))}</td><td class="num">${fmt(nodes)}</td><td class="num">${fmt(sols)}</td><td class="num">${fmt(Math.round(queensBrute(n) / nodes))}</td>`), `표 줄 n = ${n}`);
});
c.ok(Math.round(341 / 17) === 20 && Math.round(queensBrute(12) / 856189) > 1e7, "20배 남짓, 천만 배");
{ const ratios = [9, 10, 11, 12].map((n) => queensRun(n, false, false).nodes / queensRun(n - 1, false, false).nodes); c.ok(ratios.every((x) => x >= 4 && x < 5.2), "n = 8 이후 4~5배"); }
c.near(856189 * 1e-8 * 1000, 9, 0.5, "n = 12 약 9 ms"); c.has("약 9 ms", "");
c.ok(856189 * 5 ** 8 * 1e-8 > 3000 && 856189 * 5 ** 8 * 1e-8 < 3600, "5배씩 n = 20: 한 시간 가까이");
c.ok(queensRun(6, true, false).nodes === 32, "6-퀸 첫 해 32개"); c.has("노드 32개 만에", "sim-note");
// 그림 20-1
{ const r = queensRun(4, false, true); c.ok(r.nodes === 17 && queensBrute(4) === 341 && 1 + 4 + 16 + 64 + 256 === 341, "4-퀸 17, 341"); c.has("1 + 4 + 16 + 64 + 256 = 341개", "그림 설명");
  const sols = []; r.trace.forEach(() => {}); const all = [];
  const go = (q) => { if (q.length === 4) { all.push(q.join("")); return; } for (let x = 0; x < 4; x++) if (!queensConflict(q.concat(-1).map((v, i) => (i < q.length ? v : -1)), q.length, x)) go(q.concat(x)); };
  go([]); c.eq(all, ["1302", "2031"], "4-퀸 해"); c.ok(c.html.includes(">해 1302<") && c.html.includes(">해 2031<"), "그림 해 표시");
  c.ok(queensRun(4, true, false).first.join("") === "1302", "첫 해"); void sols; }
// 퀴즈 1
{ const q = [0, 2, -1, -1, -1]; const ok = [0, 1, 2, 3, 4].filter((x) => !queensConflict(q, 2, x)); c.eq(ok, [4], "퀴즈 1: 4열만"); }
// 직접 해보기 판정 함수
{ c.eq(queensConflict([0, -1, -1, -1], 1, 1), [0, 0, "↘ 대각선"], "↘"); c.eq(queensConflict([-1, 2, -1, -1], 2, 1), [1, 2, "↙ 대각선"], "↙"); c.eq(queensConflict([1, -1, -1, -1], 3, 1), [0, 1, "열"], "열"); c.ok(queensConflict([1, 3, -1, -1], 2, 0) === null, "안전");
  // queensComplete를 전수와 비교
  const allSol = (n) => { const out = []; const go = (q) => { if (q.length === n) { out.push(q); return; } for (let x = 0; x < n; x++) if (q.every((a, i) => a !== x && Math.abs(a - x) !== q.length - i)) go(q.concat(x)); }; go([]); return out; };
  [4, 5, 6].forEach((n) => { const S = allSol(n); const r = AL.rng(n);
    for (let t = 0; t < 300; t++) { const q = AL.range(n, () => (r() < 0.4 ? r.int(n) : -1)); const exists = S.some((s) => q.every((v, i) => v < 0 || s[i] === v)); const got = queensComplete(q);
      c.ok(exists === (got != null), `completable n=${n}`); if (got) c.ok(S.some((s) => s.join() === got.join()) && q.every((v, i) => v < 0 || got[i] === v), "completion is a solution"); } });
  c.ok(blocked([0, 2, -1, -1]) === 2 && blocked([1, 3, -1, -1]) === -1, "막힌 행");
  for (let s = 1; s <= 20; s++) [4, 5, 6, 8].forEach((n) => { const q = puzzle(n, s); c.ok(q.filter((v) => v >= 0).length === 1 && queensComplete(q) != null, "새 문제는 해가 있다"); }); }
// 부분집합의 합
{ const book = [3, 5, 6, 7], m = (o) => subsetRun(book, 15, o);
  c.eq([m({}).nodes, m({ over: true }).nodes, m({ sort: true, over: true }).nodes, m({ sort: true, over: true, rest: true }).nodes], [31, 28, 25, 15], "쿠폰 4장");
  c.has("전수 31개, 넘치면 자르기만 28개, 정렬까지 하면 25개, 남은 합 상한까지 쓰면 15개", "본문"); c.has("15 → 25 → 28 → 31", "sim-note");
  c.eq(m({ sort: true, over: true, rest: true }).sols.map((s) => s.map((i) => book[i]).sort((a, b) => a - b)), [[3, 5, 7]], "해 하나");
  c.has("노드 31개 중 15개만 방문하고 해 3 + 5 + 7 = 15", "그림 20-3");
  const big = [12, 7, 19, 3, 25, 9, 14, 6, 21, 17, 4, 11], b = (o) => subsetRun(big, 60, o);
  c.eq([b({}).nodes, b({ over: true }).nodes, b({ sort: true, over: true }).nodes, b({ sort: true, over: true, rest: true }).nodes], [8191, 3011, 2429, 1975], "수 12개");
  c.has("노드는 전수 8,191개 → 넘침 3,011개 → 정렬 2,429개 → 남은 합 1,975개", "본문");
  // 해의 수를 비트마스크 전수로
  let cnt = 0; for (let mk = 0; mk < 1 << 12; mk++) { let s = 0; for (let i = 0; i < 12; i++) if (mk >> i & 1) s += big[i]; if (s === 60) cnt++; }
  c.ok(cnt === 57 && [{}, { over: true }, { sort: true, over: true }, { sort: true, over: true, rest: true }].every((o) => b(o).sols.length === 57), "해 57개"); c.has("해가 57개 있고", "");
  // 무작위로: 가지치기한 결과의 해 집합 = 전수
  const r = AL.rng(5);
  for (let t = 0; t < 200; t++) { const a = AL.range(1 + r.int(9), () => 1 + r.int(20)), T = 1 + r.int(60), key = (x) => x.map((s) => s.slice().sort((p, q) => p - q).join(",")).sort().join("|");
    const base = key(subsetRun(a, T, {}).sols); [{ over: true }, { sort: true, over: true }, { rest: true }, { sort: true, over: true, rest: true }].forEach((o) => c.ok(key(subsetRun(a, T, o).sols) === base, "가지치기는 해를 잃지 않는다")); c.ok(subsetRun(a, T, {}).nodes === 2 ** (a.length + 1) - 1, "전수 노드"); } }
// 생성
{ const p = genRun(4, 4, "perm"), cb = genRun(5, 3, "comb"), sb = genRun(4, 0, "sub");
  c.ok(p.out.length === 24 && p.nodes === 65 && 1 + 4 + 12 + 24 + 24 === 65, "순열 65"); c.has("1 + 4 + 12 + 24 + 24 = 65개", "");
  c.ok(cb.out.length === 10 && cb.nodes === 26, "조합 26"); c.has("1 + 5 + 10 + 10 = 26개", "");
  c.ok(sb.out.length === 16 && sb.nodes === 16, "부분집합 2^4");
  const lex = (o) => o.every((x, i) => !i || o[i - 1].join(",") < x.join(",")); c.ok(lex(p.out) && lex(cb.out), "사전식");
  for (let n = 1; n <= 5; n++) for (let k = 0; k <= n; k++) { c.ok(genRun(n, k, "perm").out.length === AL.factorial(n) / AL.factorial(n - k), "P(n,k)"); c.ok(genRun(n, k, "comb").out.length === AL.binom(n, k), "C(n,k)"); }
  c.ok(genRun(4, 3, "perm").out.length / genRun(4, 3, "comb").out.length === 6, "6분의 1"); }
// 스도쿠
{ const E = "530070000600195000098000060800060003400803001700020006060000280000419005000080079".split("").map(Number), H = "800000000003600000070090200050007000000045700000100030001000068008500010090000400".split("").map(Number);
  const valid = (g) => { for (let k = 0; k < 9; k++) { const row = new Set(), col = new Set(), bx = new Set(); for (let j = 0; j < 9; j++) { row.add(g[k * 9 + j]); col.add(g[j * 9 + k]); bx.add(g[(3 * Math.floor(k / 3) + Math.floor(j / 3)) * 9 + 3 * (k % 3) + (j % 3)]); } if ([row, col, bx].some((s) => s.size !== 9 || s.has(0))) return false; } return true; };
  const count = (g0) => { const g = g0.slice(); let n = 0; const ok = (i, d) => { const r = Math.floor(i / 9), cc = i % 9; for (let k = 0; k < 9; k++) if (g[r * 9 + k] === d || g[k * 9 + cc] === d) return false; const br = r - r % 3, bc = cc - cc % 3; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (g[(br + a) * 9 + bc + b] === d) return false; return true; }; const go = (i) => { if (n > 1) return; while (i < 81 && g[i]) i++; if (i === 81) { n++; return; } for (let d = 1; d <= 9; d++) if (ok(i, d)) { g[i] = d; go(i + 1); g[i] = 0; } }; go(0); return n; };
  c.ok(count(E) === 1 && count(H) === 1, "두 퍼즐의 해는 하나");
  c.ok(E.filter(Boolean).length === 30 && H.filter(Boolean).length === 21, "단서 30, 21");
  const e = [0, 1, 2].map((m) => sudoku(E, m, 0, 1e6)), h = [0, 1, 2].map((m) => sudoku(H, m, 0, 1e6));
  [...e, ...h].forEach((r) => c.ok(r.solved && valid(r.grid), "풀이가 맞다"));
  c.ok(e.every((r, i) => r.grid.join() === e[0].grid.join()) && h.every((r) => r.grid.join() === h[0].grid.join()), "같은 해");
  c.eq(e.map((r) => r.tries), [4208, 51, 51], "쉬운 퍼즐"); c.eq(h.map((r) => r.tries), [49558, 13810, 2024], "어려운 퍼즐"); c.eq(h.map((r) => r.guesses), [28362, 1850, 172], "갈림길");
  c.has("숫자를 4,208번 써 보고", ""); c.has("49,558번이 든다", ""); c.has("단순 49,558번, MRV만 13,810번, MRV와 제약 전파를 함께 쓰면 2,024번", ""); c.has("28,362번, 1,850번, 172번", ""); c.has("빈칸 51개를 51번 만에", "");
  c.near(49558 / 2024, 24.5, 0.05, "24.5배"); c.near(49558 / 13810, 3.6, 0.05, "3.6배"); c.has("49,558 ÷ 2,024 ≈ 24.5배", "");
  c.ok(sudoku(new Array(81).fill(0), 0, 0, 1e6).tries === 391, "빈 판 391"); c.has("391번 만에", "");
  const bad = E.slice(); bad[2] = 5; c.ok(sudoku(bad, 2, 0, 1e6).bad >= 0, "단서 충돌");
  // 트레이스 재생 = 최종 판
  const r = sudoku(H, 2, 1e9, 1e6), g = H.slice(); r.trace.forEach((t) => { g[t[1]] = t[0] === "set" ? t[2] : 0; }); c.ok(g.join() === r.grid.join(), "트레이스 재생"); }
// 분기 한정법
{ const items = [{ w: 4, v: 40 }, { w: 7, v: 42 }, { w: 5, v: 25 }, { w: 3, v: 12 }], b = knapBnb(items, 10, true, 100), f = knapBnb(items, 10, false, 100);
  c.ok(b.best === 65 && f.best === 65 && AL.knapsack(items, 10).best === 65 && b.chosen.join() === "0,2", "최선 65 = 물건 1, 3");
  c.ok(b.nodes === 7 && f.nodes === 20 && 2 ** 5 - 1 === 31, "7, 20, 31"); c.has("방문한 노드는 7개로, 전체 트리 31개, 넘치기만 자를 때 20개", "그림 설명"); c.has("20개를 모두 돈다", "");
  c.near(fracBound(b.items, 0, 0, 0, 10), 76, 1e-9, "루트 상한"); c.has("40 + 42 × 6/7 = 76", "");
  const ids = Object.fromEntries(b.trace.map((e) => [e.id, e])); c.ok(ids[10].kind === "cut" && ids[10].ub === 52 && ids[2].kind === "cut" && ids[2].ub === 57 && ids[4].ub === 69, "상한 52, 57, 69");
  c.ok(c.html.includes(">상한 76<") && c.html.includes(">상한 69<") && c.html.includes("상한 ≤ 최선 65 → 자름"), "그림 20-4 글자");
  // 퀴즈 4
  c.near(fracBound([{ w: 2, v: 12 }, { w: 4, v: 16 }], 0, 0, 20, 5), 44, 1e-9, "퀴즈 상한 44");
  const r = knapItems(20, 1), x = knapBnb(r.items, r.W, false, 0), y = knapBnb(r.items, r.W, true, 0);
  c.ok(x.nodes === 1192886 && y.nodes === 91 && x.best === y.best && y.best === AL.knapsack(r.items, r.W).best, "무작위 20개"); c.has("노드 1,192,886개를 방문한다(시드 1)", ""); c.has("91개다", "");
  c.ok(r.items.every((t) => t.w >= 5 && t.w <= 30 && t.v >= 0.6 * t.w - 0.5 && t.v <= 1.4 * t.w + 0.5), "무게 5~30, 가치 0.6~1.4배");
  c.eq(2 ** 21 - 1, 2097151, "전체 트리 n = 20");
  for (let s = 1; s <= 40; s++) { const n = 4 + (s % 12), k = knapItems(n, s), a = knapBnb(k.items, k.W, true, 0), d = AL.knapsack(k.items, k.W).best; c.ok(a.best === d && knapBnb(k.items, k.W, false, 0).best === d, "분기 한정 = DP"); c.ok(AL.sum(a.chosen.map((i) => k.items[i].w)) <= k.W && AL.sum(a.chosen.map((i) => k.items[i].v)) === d, "고른 물건"); } }
// 반복 깊이 증가
{ const N = (b, d) => AL.sum(AL.range(d + 1, (i) => b ** i)), I = (b, d) => AL.sum(AL.range(d + 1, (j) => N(b, j)));
  c.ok(N(10, 6) === 1111111 && I(10, 6) === 1234567, "1,111,111과 1,234,567"); c.has("1,111,111개", ""); c.has("1,234,567개", ""); c.near(I(10, 6) / N(10, 6) - 1, 0.11, 0.005, "11%");
  c.ok(N(2, 10) === 2047 && I(2, 10) === 4083, "퀴즈 7"); c.has("4,094 − 11 = 4,083개", ""); }
// 퀴즈 3: used를 지우지 않는 버그
{ const out = [], used = [], path = []; const gen = () => { if (path.length === 3) { out.push(path.slice()); return; } for (let x = 1; x <= 3; x++) if (!used[x]) { used[x] = true; path.push(x); gen(); path.pop(); } }; gen(); c.eq(out, [[1, 2, 3]], "퀴즈 3"); }
c.done();
