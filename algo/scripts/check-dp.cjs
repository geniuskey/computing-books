/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("dp");
const NAMES = ["fibCalls", "fibMemoCalls", "fibTree", "stairTrace", "coinGrid", "parseCell", "waysOrdered", "gridPaths", "knapTrace", "knap1D", "topDownVisited", "pseudoStats"];
const F = {}; NAMES.forEach((n) => { F[n] = c.fn(n, NAMES.filter((m) => m !== n)); });
const html = c.html;
// ---------------------------------------------------------------- 그림(계산으로 다시 만들어 본문 SVG와 비교)
const r1 = (v) => +v.toFixed(1);
function fig1() {
  const t = F.fibTree(5), X = (x) => r1(70 + x * 94), Y = (d) => 34 + d * 62;
  let s = "";
  t.nodes.forEach((nd) => { if (nd.parent >= 0) { const p = t.nodes[nd.parent]; s += `<path d="M${X(p.x)} ${Y(p.d)}L${X(nd.x)} ${Y(nd.d)}" class="s-line"/>`; } });
  t.nodes.forEach((nd) => { s += `<rect x="${X(nd.x) - 26}" y="${Y(nd.d) - 15}" width="52" height="30" rx="8" class="${nd.dup ? "f-warn-soft" : "f-acc-soft"} s-line"/><text x="${X(nd.x)}" y="${Y(nd.d) + 5}" text-anchor="middle" class="t-mono">f(${nd.k})</text>`; });
  return { s, t };
}
function fig2() {
  const T = F.gridPaths(4, 5, [7]), cw = 70, x0 = 230, y0 = 30;
  let s = "";
  T.forEach((row, r) => row.forEach((v, c) => {
    const blk = r * 5 + c === 7, end = r === 3 && c === 4, st = r === 0 && c === 0;
    s += `<rect x="${x0 + c * cw}" y="${y0 + r * 56}" width="${cw - 4}" height="52" rx="6" class="${blk ? "f-bad-soft" : end ? "f-ok-soft" : st ? "f-acc-soft" : "f-surface"} s-line"/>`;
    s += `<text x="${x0 + c * cw + 33}" y="${y0 + r * 56 + 32}" text-anchor="middle" class="t-mono" style="font-weight:700">${blk ? "막힘" : v}</text>`;
  }));
  return { s, T };
}
function fig3() {
  const items = [[2, 3], [3, 4], [4, 5], [5, 6]].map(([w, v]) => ({ w, v })), k = F.knapTrace(items, 8), path = new Set();
  let c = 8; for (let i = 4; i >= 0; i--) { path.add(i + "," + c); if (i && k.T[i][c] !== k.T[i - 1][c]) c -= items[i - 1].w; }
  const cw = 56, x0 = 230, y0 = 40;
  let s = AL.range(9, (cc) => `<text x="${x0 + cc * cw + 26}" y="${y0 - 12}" text-anchor="middle" class="t-dim t-mono">${cc}</text>`).join("");
  k.T.forEach((row, i) => {
    s += `<text x="20" y="${y0 + i * 40 + 25}" class="t">${i ? `${"ABCD"[i - 1]} (무게 ${items[i - 1].w}, 가치 ${items[i - 1].v})` : "물건 없음"}</text>`;
    row.forEach((v, cc) => { s += `<rect x="${x0 + cc * cw}" y="${y0 + i * 40}" width="${cw - 4}" height="36" rx="5" class="${path.has(i + "," + cc) ? "f-ok-soft" : "f-surface"} s-line"/><text x="${x0 + cc * cw + 26}" y="${y0 + i * 40 + 23}" text-anchor="middle" class="t-mono">${v}</text>`; });
  });
  return { s, k, path: [...path] };
}
const g1 = fig1(), g2 = fig2(), g3 = fig3();
c.ok(html.includes(g1.s), "그림 18-1"); c.ok(html.includes(g2.s), "그림 18-2"); c.ok(html.includes(g3.s), "그림 18-3");
c.ok(g1.t.nodes.length === 15 && g1.t.nodes.filter((n) => n.dup).length === 9, "fib(5) 15번 중 9번 중복");
c.ok(g1.t.nodes.filter((n) => n.k === 3).length === 2 && g1.t.nodes.filter((n) => n.k === 2).length === 3, "f(3) 두 번, f(2) 세 번");
c.has("호출은 15번인데"); c.has("노란 칸 9개");
c.ok(g2.T[3][4] === 17 && AL.binom(7, 3) === 35, "그림 18-2: 17, 35");
c.ok(g3.k.best === 10 && g3.k.chosen.join() === "1,3" && g3.k.T[3][8] === 9 && g3.k.T[3][3] === 4 && g3.k.T[2][3] === 4 && g3.k.T[1][3] === 3, "그림 18-3 값");
// ---------------------------------------------------------------- 피보나치
const fibs = [0, 1]; for (let i = 2; i <= 60; i++) fibs[i] = fibs[i - 1] + fibs[i - 2];
for (let n = 0; n <= 45; n++) c.ok(F.fibCalls(n) === 2 * fibs[n + 1] - 1, `C(${n}) = 2F(n+1) − 1`);
for (let n = 1; n <= 60; n++) c.ok(F.fibMemoCalls(n) === 2 * n - 1, "메모 2n − 1");
{ let calls = 0; const f = (k) => { calls++; return k < 2 ? k : f(k - 1) + f(k - 2); }; f(20); c.ok(calls === F.fibCalls(20), "실제 재귀 호출 수"); }
c.ok(F.fibCalls(30) === 2692537 && fibs[31] === 1346269, "fib(30) 2,692,537"); c.has("2,692,537번"); c.has("2 × 1,346,269 − 1 = 2,692,537번");
c.ok(F.fibMemoCalls(30) === 59, "59번"); c.has("59번으로 준다");
c.ok(F.fibCalls(40) === 331160281 && F.fibCalls(40) / 1e8 > 3, "fib(40) 331,160,281, 3초 넘게"); c.has("331,160,281번 호출한다"); c.has("3초 넘게");
// ---------------------------------------------------------------- 계단
{ const t = F.stairTrace(10, [1, 2, 3], []); c.eq(t.ways, [1, 1, 2, 4, 7, 13, 24, 44, 81, 149, 274], "계단 1·2·3"); c.has("1, 2, 4, 7, 13, 24, 44, 81, 149, 274로 이어지고, 10칸이면 274가지다"); }
c.ok(F.stairTrace(10, [1, 2, 3], [4]).ways[10] === 106, "4번 칸이 부서지면 106"); c.has("274가 106이 된다");
c.ok(F.stairTrace(6, [1, 2], []).ways.join() === "1,1,2,3,5,8,13" && F.stairTrace(6, [1, 2, 3], []).ways[6] === 24 && F.stairTrace(7, [1, 2], []).ways[7] === 21, "퀴즈 13 / 21 / 24");
{ // 전수: 걸음 수열을 모두 세기
  const brute = (n, S, B) => { let cnt = 0; const go = (p) => { if (B.includes(p)) return; if (p === n) { cnt++; return; } S.forEach((s) => { if (p + s <= n) go(p + s); }); }; go(0); return cnt; };
  const g = AL.rng(3);
  for (let t = 0; t < 200; t++) { const n = 1 + g.int(12), S = [[1, 2], [1, 2, 3], [1, 3], [2, 3]][g.int(4)], B = AL.range(n, (i) => i + 1).filter(() => g() < 0.15); c.ok(F.stairTrace(n, S, B).ways[n] === brute(n, S, B), "계단 = 전수"); }
}
// ---------------------------------------------------------------- 거스름돈
c.eq(F.coinGrid([1, 3, 4], 10, "min")[0], [0, 1, 2, 1, 1, 2, 2, 2, 2, 3, 3], "best {1,3,4}"); c.has("best[0..10] = 0, 1, 2, 1, 1, 2, 2, 2, 2, 3, 3이다");
c.ok(F.coinGrid([1, 2, 5], 5, "ways")[2][5] === 4 && F.waysOrdered([1, 2, 5], 5)[5] === 9, "조합 4, 순서 9"); c.has("조합은 4가지"); c.has("순서를 따지면 9가지다");
{ const b = F.coinGrid([1, 4, 5], 8, "min")[0]; c.ok(b[8] === 2 && b[7] === 3 && b[4] === 1 && b[3] === 3, "퀴즈 {1,4,5} 8"); }
{ const g = AL.rng(4);
  for (let t = 0; t < 300; t++) { const co = AL.sorted(Array.from(new Set(AL.range(1 + g.int(3), () => 1 + g.int(8))))), N = 1 + g.int(20), r = AL.coinChange(co, N);
    c.ok(F.coinGrid(co, N, "min")[0][N] === r.min, "min = AL.coinChange"); const W = F.coinGrid(co, N, "ways"); c.ok(W[W.length - 1][N] === r.ways, "ways = AL.coinChange");
    // 순서 있는 경우의 수 = 전수
    let cnt = 0; const go = (a) => { if (a === 0) { cnt++; return; } co.forEach((x) => { if (x <= a) go(a - x); }); }; if (N <= 14) { go(N); c.ok(F.waysOrdered(co, N)[N] === cnt, "순서 = 전수"); }
    const td = F.topDownVisited(co, N); c.ok(td.best === r.min && td.seen.size <= N + 1, "하향식 답 같음"); }
}
{ const t = F.topDownVisited([10, 50, 100, 500], 760); c.ok(t.seen.size === 77 && t.best === 5, "원화 760: 77칸"); c.has("761칸을 모두 채우지만"); c.has("77칸(10원 단위)"); c.ok(F.topDownVisited([1, 3, 4], 30).seen.size === 31, "1·3·4 30 전부"); }
c.ok(F.parseCell(" 7 ") === 7 && F.parseCell("∞") === Infinity && F.parseCell("x") === Infinity && F.parseCell("abc") === null && F.parseCell("") === null, "parseCell");
// ---------------------------------------------------------------- 격자
c.ok(F.gridPaths(5, 5, [])[4][4] === 70 && AL.binom(8, 4) === 70, "5×5 70"); c.has("\\binom{8}{4} = 70");
c.ok(F.gridPaths(5, 5, [12])[4][4] === 34 && 6 * 6 === 36, "가운데 막힘 34");
{ const t = F.gridPaths(3, 3, [4]); c.ok(t[2][2] === 2 && t.map((r) => r.join(",")).join(" ") === "1,1,1 1,0,1 1,1,2", "퀴즈 3×3"); }
{ const brute = (R, C, B) => { let n = 0; const go = (r, q) => { if (r >= R || q >= C || B.includes(r * C + q)) return; if (r === R - 1 && q === C - 1) { n++; return; } go(r + 1, q); go(r, q + 1); }; go(0, 0); return n; };
  const g = AL.rng(6); for (let t = 0; t < 200; t++) { const R = 1 + g.int(6), C = 1 + g.int(6), B = AL.range(R * C, (i) => i).filter((i) => i > 0 && g() < 0.2); c.ok(F.gridPaths(R, C, B)[R - 1][C - 1] === brute(R, C, B), "격자 = 전수"); } }
// ---------------------------------------------------------------- 배낭
{ const it = [[2, 3], [3, 4], [4, 5], [5, 6]].map(([w, v]) => ({ w, v }));
  c.ok(F.knap1D(it, 8, false) === 10 && F.knap1D(it, 8, true) === 12, "1차원 10 / 앞에서부터 12"); c.has("A를 네 번 담은 12가 나온다");
  c.has("T[4][8] = 10"); c.has("답은 B + D(무게 8, 가치 10)다");
  c.ok(F.pseudoStats(4, 0).cells === 45 && F.pseudoStats(4, 3).cells === 40005 && F.pseudoStats(4, 3).W === 8000, "45칸 → 40,005칸"); c.has("5 × 8,001 = 40,005칸"); c.has("5 × 9 = 45칸");
  for (let k = 0; k <= 4; k++) { const sc = it.map((x) => ({ w: x.w * Math.pow(10, k), v: x.v })); c.ok(F.knap1D(sc, 8 * Math.pow(10, k), false) === 10, "단위를 바꿔도 10"); }
  const g = AL.rng(8);
  for (let t = 0; t < 300; t++) { const items = AL.range(1 + g.int(6), () => ({ w: 1 + g.int(7), v: 1 + g.int(9) })), W = 1 + g.int(14), kt = F.knapTrace(items, W), ref = AL.knapsack(items, W);
    let best = 0; for (let m = 0; m < 1 << items.length; m++) { let w = 0, v = 0; items.forEach((x, i) => { if (m >> i & 1) { w += x.w; v += x.v; } }); if (w <= W) best = Math.max(best, v); }
    c.ok(kt.best === best && ref.best === best && F.knap1D(items, W, false) === best, "배낭 = 전수");
    c.ok(AL.sum(kt.chosen.map((i) => items[i].w)) <= W && AL.sum(kt.chosen.map((i) => items[i].v)) === best, "역추적한 물건이 답");
    const ub = new Array(W + 1).fill(0); for (let x = 1; x <= W; x++) items.forEach((it2) => { if (it2.w <= x) ub[x] = Math.max(ub[x], ub[x - it2.w] + it2.v); });
    c.ok(F.knap1D(items, W, true) === ub[W] && ub[W] >= best, "앞에서부터 = 무한 배낭");
    c.ok(kt.ev.filter((e) => e.type === "cell").length === items.length * (W + 1), "칸 수 n(W+1)"); }
}
c.ok(Math.abs(Math.log2(10) - 3.32) < 0.01, "10배는 3.3비트"); c.has("3.3비트 남짓");
c.done();
