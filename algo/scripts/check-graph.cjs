/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 12장 그래프와 탐색: 본문 숫자, 그림 12-1~12-5의 좌표와 값, 장 안의 계산 함수(직접 해보기의 판정 포함)를 다시 확인한다.
   node algo/scripts/check-graph.cjs           검사
   node algo/scripts/check-graph.cjs --print   그림 SVG 안쪽을 다시 만들어 출력한다(원고에 붙여 넣을 때) */
const { AL, check } = require("./lib/chapter.cjs");
const L = (v) => String.fromCharCode(65 + v);
const r1 = (v) => +v.toFixed(1);

/* ---------- 본문의 예제 그래프 ---------- */
const G4 = { n: 4, edges: [[0, 1], [0, 2], [1, 2], [2, 3]], directed: false };                      // 그림 12-1(가), 12-2
const BOOK = { n: 8, edges: [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 5], [4, 6], [5, 7], [6, 7]], directed: false }; // 교과서 예(사다리)
const BOOK_XY = [[80, 150], [200, 70], [200, 230], [330, 70], [330, 230], [460, 70], [460, 230], [580, 150]];
const DIR = { n: 7, edges: [[0, 1], [0, 2], [0, 4], [1, 3], [2, 3], [2, 4], [3, 0], [4, 5], [5, 2], [5, 6]], directed: true }; // 그림 12-4
const DIR_XY = [[220, 45], [110, 120], [330, 120], [110, 215], [330, 200], [430, 265], [250, 275]];

/* ---------- 그림 생성기 ---------- */
const FIGS = (function () {
  function edgeLine(a, b, r, attrs, head) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
    const x1 = r1(a[0] + ux * r), y1 = r1(a[1] + uy * r), x2 = r1(b[0] - ux * (r + (head ? 2 : 0))), y2 = r1(b[1] - uy * (r + (head ? 2 : 0)));
    let s = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${attrs}/>`;
    if (head) {
      const hx = r1(b[0] - ux * r), hy = r1(b[1] - uy * r), s1 = 9, w = 4.5;
      const p = (k, side) => `${r1(hx - ux * s1 * k + -uy * w * side)},${r1(hy - uy * s1 * k + ux * w * side)}`;
      s += `<polygon points="${hx},${hy} ${p(1, 1)} ${p(1, -1)}" ${head}/>`;
    }
    return s;
  }
  const node = (p, label, cls = "f-surface s-line", txt = "t") => `<circle cx="${p[0]}" cy="${p[1]}" r="16" class="${cls}"/><text x="${p[0]}" y="${p[1] + 5}" text-anchor="middle" class="${txt}" style="font-weight:700">${label}</text>`;
  // 그림 12-1: 세 종류의 그래프
  function fig1() {
    const ox = [40, 300, 560], P = [[40, 60], [160, 60], [100, 150], [40, 210]].map(([x, y]) => [x, y]);
    let s = "";
    // (가) 무방향: G4와 차수
    const pa = P.map(([x, y]) => [ox[0] + x, y]), deg = new Array(4).fill(0);
    G4.edges.forEach(([u, v]) => { deg[u]++; deg[v]++; });
    s += G4.edges.map(([u, v]) => edgeLine(pa[u], pa[v], 16, 'class="s-line" stroke-width="2"')).join("");
    s += pa.map((p, v) => node(p, L(v)) + `<text x="${p[0] + 22}" y="${p[1] - 14}" class="t-dim" style="font-size:12px">차수 ${deg[v]}</text>`).join("");
    s += `<text x="${ox[0]}" y="22" class="t" style="font-weight:700">(가) 무방향 그래프</text>`;
    // (나) 방향
    const DE = [[0, 1], [1, 2], [2, 0], [2, 3]], pb = P.map(([x, y]) => [ox[1] + x, y]);
    s += DE.map(([u, v]) => edgeLine(pb[u], pb[v], 16, 'class="s-line" stroke-width="2"', 'class="t"')).join("");
    s += pb.map((p, v) => node(p, L(v))).join("");
    s += `<text x="${ox[1]}" y="22" class="t" style="font-weight:700">(나) 방향 그래프</text>`;
    // (다) 가중치
    const WE = [[0, 1, 4], [0, 2, 2], [1, 2, 5], [2, 3, 7]], pc = P.map(([x, y]) => [ox[2] + x, y]);
    s += WE.map(([u, v]) => edgeLine(pc[u], pc[v], 16, 'class="s-line" stroke-width="2"')).join("");
    s += WE.map(([u, v, w]) => { const mx = (pc[u][0] + pc[v][0]) / 2, my = (pc[u][1] + pc[v][1]) / 2; return `<rect x="${mx - 11}" y="${my - 10}" width="22" height="20" rx="5" class="f-elev s-line"/><text x="${mx}" y="${my + 5}" text-anchor="middle" class="t-mono" style="font-size:12px">${w}</text>`; }).join("");
    s += pc.map((p, v) => node(p, L(v))).join("");
    s += `<text x="${ox[2]}" y="22" class="t" style="font-weight:700">(다) 가중치 그래프</text>`;
    return { s, deg };
  }
  // 그림 12-2: G4의 인접 행렬과 인접 리스트
  function fig2() {
    const n = G4.n, M = AL.range(n, () => new Array(n).fill(0)), A = AL.adj(G4);
    G4.edges.forEach(([u, v]) => { M[u][v] = 1; M[v][u] = 1; });
    const x0 = 80, y0 = 70, c = 40;
    let s = `<text x="40" y="26" class="t" style="font-weight:700">인접 행렬 (4 × 4 = 16칸)</text>`;
    s += AL.range(n).map((j) => `<text x="${x0 + j * c + c / 2}" y="${y0 - 10}" text-anchor="middle" class="t-dim" style="font-weight:700">${L(j)}</text>`).join("");
    for (let i = 0; i < n; i++) {
      s += `<text x="${x0 - 14}" y="${y0 + i * c + c / 2 + 5}" text-anchor="middle" class="t-dim" style="font-weight:700">${L(i)}</text>`;
      for (let j = 0; j < n; j++) s += `<rect x="${x0 + j * c}" y="${y0 + i * c}" width="${c}" height="${c}" class="${M[i][j] ? "f-acc-soft" : "f-surface"} s-line"/><text x="${x0 + j * c + c / 2}" y="${y0 + i * c + c / 2 + 5}" text-anchor="middle" class="${M[i][j] ? "t-acc" : "t-dim"} t-mono">${M[i][j]}</text>`;
    }
    const lx = 420;
    s += `<text x="${lx}" y="26" class="t" style="font-weight:700">인접 리스트 (항목 ${2 * G4.edges.length}개)</text>`;
    A.forEach((nb, i) => {
      const y = y0 + i * c;
      s += `<rect x="${lx}" y="${y + 4}" width="36" height="32" rx="5" class="f-elev s-line"/><text x="${lx + 18}" y="${y + 25}" text-anchor="middle" class="t" style="font-weight:700">${L(i)}</text>`;
      nb.forEach(({ to }, k) => {
        const bx = lx + 60 + k * 62;
        s += `<path d="M${k ? bx - 20 : lx + 36} ${y + 20}H${bx - 4}" class="s-line"/><rect x="${bx}" y="${y + 6}" width="40" height="28" rx="5" class="f-acc-soft s-line"/><text x="${bx + 20}" y="${y + 25}" text-anchor="middle" class="t-acc t-mono">${L(to)}</text>`;
      });
    });
    return { s, M, ones: M.flat().reduce((a, b) => a + b, 0) };
  }
  // 그림 12-3: 교과서 예의 BFS 레벨
  function fig3() {
    const b = AL.bfs(BOOK, 0), lv = AL.range(5, (d) => AL.range(BOOK.n).filter((v) => b.dist[v] === d));
    const pos = [];
    lv.forEach((vs, d) => vs.forEach((v, i) => { pos[v] = [90 + d * 150, r1(150 + (i - (vs.length - 1) / 2) * 110)]; }));
    let s = lv.map((vs, d) => `<rect x="${60 + d * 150}" y="40" width="60" height="220" rx="10" class="f-acc2-soft"/><text x="${90 + d * 150}" y="282" text-anchor="middle" class="t-dim">레벨 ${d}</text>`).join("");
    s += BOOK.edges.map(([u, v]) => { const tree = b.parent[v] === u || b.parent[u] === v; return edgeLine(pos[u], pos[v], 16, tree ? 'class="s-acc" stroke-width="3"' : 'class="s-line" stroke-width="1.5" stroke-dasharray="5 4"'); }).join("");
    s += AL.range(BOOK.n).map((v) => node(pos[v], L(v), v === 0 ? "f-acc" : "f-surface s-line", v === 0 ? "t\" style=\"fill:var(--on-accent)" : "t")).join("");
    return { s, b, lv };
  }
  // 그림 12-4: 방향 그래프 DFS의 시각과 간선 종류, 괄호 구조
  function fig4() {
    const d = AL.dfs(DIR, 0, { all: true }), kinds = {};
    d.trace.forEach((t) => { if (t[0] === "edge") kinds[t[1] + "," + t[2]] = t[3]; });
    const STY = { tree: 'class="s-acc" stroke-width="3"', back: 'style="stroke:var(--c1)" stroke-width="2" stroke-dasharray="6 4"', forward: 'style="stroke:var(--c3)" stroke-width="2"', cross: 'style="stroke:var(--c4)" stroke-width="2" stroke-dasharray="2 3"' };
    const HEAD = { tree: 'class="f-acc"', back: 'style="fill:var(--c1)"', forward: 'style="fill:var(--c3)"', cross: 'style="fill:var(--c4)"' };
    const P = DIR_XY;
    let s = DIR.edges.map(([u, v]) => { const k = kinds[u + "," + v]; return edgeLine(P[u], P[v], 16, STY[k], HEAD[k]); }).join("");
    s += P.map((p, v) => node(p, L(v)) + `<text x="${p[0]}" y="${p[1] + 34}" text-anchor="middle" class="t-mono" style="font-size:11.5px">${d.pre[v]}/${d.post[v]}</text>`).join("");
    // 괄호 구조: 깊이별 줄에 [pre, post] 막대
    const depth = new Array(DIR.n).fill(0);
    d.order.forEach((v) => { if (d.parent[v] >= 0) depth[v] = depth[d.parent[v]] + 1; });
    const T = 2 * DIR.n - 1, X = (t) => r1(500 + t * 20);
    s += `<text x="500" y="26" class="t" style="font-weight:700">[방문 시각, 끝난 시각]</text>`;
    s += AL.range(T + 1).map((t) => `<text x="${X(t)}" y="292" text-anchor="middle" class="t-mono" style="font-size:10.5px">${t}</text>`).join("");
    s += d.order.map((v) => `<rect x="${X(d.pre[v]) - 6}" y="${52 + depth[v] * 44}" width="${r1(X(d.post[v]) - X(d.pre[v]) + 12)}" height="26" rx="13" class="f-acc-soft s-acc"/><text x="${r1((X(d.pre[v]) + X(d.post[v])) / 2)}" y="${70 + depth[v] * 44}" text-anchor="middle" class="t" style="font-weight:700">${L(v)}</text>`).join("");
    return { s, d, kinds, depth };
  }
  // 그림 12-5: 이분 그래프와 홀수 사이클 (BFS 레벨의 홀짝으로 칠한다)
  function fig5() {
    const side = (g) => AL.bfs(g, 0).dist.map((x) => x % 2);
    const left = side(BOOK), withBC = { n: 8, edges: BOOK.edges.concat([[1, 2]]), directed: false }, right = side(withBC);
    const sc = (p, ox) => [r1(ox + p[0] * 0.58), r1(40 + p[1] * 0.8)];
    let s = "";
    [[BOOK, left, 20, "(가) 사다리: 이분 그래프"], [withBC, right, 420, "(나) B–C를 더하면: 홀수 사이클 A–B–C"]].forEach(([g, col, ox, title], j) => {
      const P = BOOK_XY.map((p) => sc(p, ox));
      s += `<text x="${ox}" y="24" class="t" style="font-weight:700">${title}</text>`;
      s += g.edges.map(([u, v]) => { const bad = j === 1 && col[u] === col[v]; const odd = j === 1 && [u, v].every((x) => x <= 2); return edgeLine(P[u], P[v], 16, bad ? 'style="stroke:var(--bad)" stroke-width="3.5"' : odd ? 'style="stroke:var(--bad)" stroke-width="2.5" stroke-dasharray="6 4"' : 'class="s-line" stroke-width="2"'); }).join("");
      s += P.map((p, v) => node(p, L(v), col[v] ? "s-line\" style=\"fill:var(--c4)" : "s-line\" style=\"fill:var(--c3)", "t\" style=\"fill:var(--on-accent)")).join("");
    });
    return { s, left, right };
  }
  return { fig1, fig2, fig3, fig4, fig5 };
})();

if (process.argv[2] === "--print") {
  ["fig1", "fig2", "fig3", "fig4", "fig5"].forEach((f) => console.log(`\n==== ${f}\n${FIGS[f]().s}`));
  process.exit(0);
}

const c = check("graph");
const f1 = FIGS.fig1(), f2 = FIGS.fig2(), f3 = FIGS.fig3(), f4 = FIGS.fig4(), f5 = FIGS.fig5();
["그림 12-1", "그림 12-2", "그림 12-3", "그림 12-4", "그림 12-5"].forEach((name, i) => c.ok(c.html.includes([f1, f2, f3, f4, f5][i].s), name + " SVG가 계산과 같다"));
c.has("그림 12-5.", "그림 번호");

/* ---------- 1절: 차수 ---------- */
c.eq(f1.deg, [2, 2, 3, 1], "그림 12-1 차수");
c.has(`차수의 합은 ${AL.sum(f1.deg)}이고 간선 수 ${G4.edges.length}의 두 배다`, "악수 정리");
const V = 50000, E = 130000;
c.near((2 * E) / V, 5.2, 1e-12, "골목지도 평균 차수"); c.has("평균 차수는 2 × 130,000 ÷ 50,000 = 5.2", "평균 차수");

/* ---------- 2절: 표현과 메모리 ---------- */
c.eq(f2.ones, 2 * G4.edges.length, "행렬의 1 개수 = 2E");
c.near(V * V, 2.5e9, 0, "25억 칸"); c.has("25억 칸", "25억 칸");
c.near((V * V) / 8 / 1e6, 312.5, 1e-9, "1비트 312.5 MB"); c.has("312.5 MB", "312.5 MB");
c.near((V * V * 4) / 1e9, 10, 1e-12, "4바이트 10 GB"); c.has("10 GB", "10 GB");
c.has("260,000개", "리스트 항목");
const listBytes = 2 * E * 8 + (V + 1) * 4;
c.near(listBytes / 1e6, 2.28, 0.005, "리스트 2.28 MB"); c.has("약 2.28 MB", "2.28 MB");
c.near((2 * E) / (V * V) * 100, 0.0104, 5e-5, "1인 칸 0.0104%"); c.has("0.0104%", "1인 칸 비율");
const scanM = V + V * V, scanL = V + 2 * E;
c.eq(scanL, 310000, "31만"); c.has("25억 번", "행렬 BFS"); c.has("31만 번", "리스트 BFS");
c.near(scanM / 1e9, 2.5, 1e-4, "2.5초"); c.near((scanL / 1e9) * 1e3, 0.31, 1e-12, "0.31 ms"); c.has("약 2.5초", "2.5초"); c.has("0.31 ms", "0.31 ms");
c.near(scanM / scanL, 8065, 1, "약 8,000배"); c.has("약 8,000배", "배수");
{ // 퀴즈: V=10,000, E=30,000
  c.has("1억 칸", "퀴즈 행렬"); c.has("60,000개", "퀴즈 리스트"); c.near(1e8 / 6e4, 1667, 1, "약 1,700배"); c.has("약 1,700배", "퀴즈 배수");
}

/* ---------- 3절: BFS ---------- */
c.eq(f3.b.order.map(L).join(""), "ABCDEFGH", "BFS 순서");
c.eq(f3.b.dist, [0, 1, 1, 2, 2, 3, 3, 4], "BFS 거리");
c.has("A, B, C, D, E, F, G, H 순서로 방문", "BFS 방문 순서");
c.has("H까지 간선 4개", "H 거리");
c.eq(f3.lv.map((x) => x.map(L).join("")), ["A", "BC", "DE", "FG", "H"], "레벨");
c.has("레벨 2는 D와 E", "레벨 2");

/* ---------- 4절: DFS ---------- */
{
  const u = AL.dfs(BOOK, 0);
  c.eq(u.order.map(L).join(""), "ABDCEFHG", "무방향 DFS 순서"); c.has("A, B, D, C, E, F, H, G 순서로 들어간다", "DFS 순서");
  const d = f4.d, pp = AL.range(DIR.n).map((v) => `${L(v)} ${d.pre[v]}/${d.post[v]}`).join(", ");
  c.has(pp, "그림 12-4 시각"); c.eq(d.order.map(L).join(""), "ABDCEFG", "방향 DFS 순서");
  const byKind = (k) => Object.entries(f4.kinds).filter(([, x]) => x === k).map(([e]) => e.split(",").map((x) => L(+x)).join("→"));
  c.eq(byKind("back").sort(), ["D→A", "F→C"], "역방향 간선"); c.eq(byKind("forward"), ["A→E"], "앞방향 간선"); c.eq(byKind("cross"), ["C→D"], "교차 간선");
  c.has("역방향 간선은 D→A와 F→C", "본문 역방향"); c.has("앞방향 간선 A→E", "본문 앞방향"); c.has("교차 간선 C→D", "본문 교차");
  // 괄호 정리: 구간은 겹치지 않거나 포함한다
  for (let a = 0; a < DIR.n; a++) for (let b = 0; b < DIR.n; b++) { if (a === b) continue; const A = [d.pre[a], d.post[a]], B = [d.pre[b], d.post[b]]; c.ok(A[1] < B[0] || B[1] < A[0] || (A[0] < B[0] && B[1] < A[1]) || (B[0] < A[0] && A[1] < B[1]), "괄호 정리 " + L(a) + L(b)); }
}

/* ---------- 장 안의 함수 ---------- */
const sortedGraph = c.fn("sortedGraph");
const bfsStates = c.fn("bfsStates"), dfsStates = c.fn("dfsStates");
const judgeVisit = c.fn("judgeVisit", ["visitState"]);
const gridBFS = c.fn("gridBFS"), gridDFS = c.fn("gridDFS"), makeMaze = c.fn("makeMaze"), gridGraph = c.fn("gridGraph");
const islandTrace = c.fn("islandTrace"), bipartiteTrace = c.fn("bipartiteTrace");
const sparseGraph = c.fn("sparseGraph"), denseGraph = c.fn("denseGraph"), bfsScan = c.fn("bfsScan");

// sortedGraph: 이웃이 번호 순이 된다
for (let seed = 1; seed <= 20; seed++) {
  const r = AL.rng(seed), n = 3 + r.int(8), edges = [];
  for (let i = 0; i < n * 2; i++) { const u = r.int(n), v = r.int(n); if (u !== v && !edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u))) edges.push([u, v]); }
  [false, true].forEach((directed) => {
    const g = sortedGraph({ n, edges, directed }), A = AL.adj(g);
    c.ok(A.every((nb) => nb.every((x, i) => i === 0 || nb[i - 1].to < x.to)), "sortedGraph 이웃 순서");
    c.ok(g.edges.length === edges.length, "sortedGraph 간선 수");
  });
}
// bfsStates / dfsStates: 기록을 재생한 마지막 상태가 AL과 같고, 큐는 거리 순이며 차이가 1 이하
for (let seed = 1; seed <= 30; seed++) {
  const g = sortedGraph(AL.geoGraph(6 + (seed % 9), seed)), s = seed % g.n, B = bfsStates(g, s), last = B.states[B.states.length - 1], ref = AL.bfs(g, s);
  c.eq(last.dist, ref.dist, "bfsStates 거리"); c.eq(last.done, ref.order, "bfsStates 방문 순서");
  c.ok(B.states.every((st) => st.q.every((v, i) => i === 0 || (st.dist[st.q[i - 1]] <= st.dist[v] && st.dist[v] - st.dist[st.q[0]] <= 1))), "BFS 큐 불변식");
  const dg = sortedGraph({ n: g.n, edges: g.edges.map(([u, v]) => (AL.rng(seed + u * 31 + v)() < 0.5 ? [u, v] : [v, u])), directed: true });
  [g, dg].forEach((h) => {
    const D = dfsStates(h, s), dl = D.states[D.states.length - 1], dr = AL.dfs(h, s, { all: true });
    c.eq(dl.pre, dr.pre, "dfsStates pre"); c.eq(dl.post, dr.post, "dfsStates post");
    c.ok(D.states.every((st) => st.stack.every((v, i) => i === 0 || dr.parent[v] === st.stack[i - 1] || dr.parent[v] === -1)), "DFS 스택은 트리의 경로");
  });
}
// judgeVisit: 정답만 고르면 AL의 방문 순서를 끝까지 따라가고, 틀린 선택에는 이유가 붙는다
for (let seed = 1; seed <= 40; seed++) {
  const g = sortedGraph(AL.geoGraph(7 + (seed % 5), seed)), mode = seed % 2 ? "bfs" : "dfs", ord = mode === "bfs" ? AL.bfs(g, 0).order : AL.dfs(g, 0).order;
  for (let k = 1; k < g.n; k++) {
    c.ok(judgeVisit(g, 0, mode, k, ord[k]).ok, "judgeVisit 정답");
    for (let v = 0; v < g.n; v++) if (v !== ord[k]) { const j = judgeVisit(g, 0, mode, k, v); c.ok(!j.ok && j.want === ord[k] && j.why.length > 8, "judgeVisit 오답 이유"); }
  }
}
{ // 교과서 예: B 다음에 D를 고르면 BFS는 C가 먼저라고 알려 준다
  const g = sortedGraph(BOOK), j = judgeVisit(g, 0, "bfs", 2, 3);
  c.ok(!j.ok && j.want === 2 && /C/.test(j.why), "BFS 오답 설명");
  const k = judgeVisit(g, 0, "dfs", 2, 2); c.ok(!k.ok && k.want === 3, "DFS 오답: B에서 D로 먼저 간다");
}
// 격자: gridBFS 거리 = 격자를 그래프로 바꾼 AL.bfs, gridDFS 경로는 벽을 지나지 않는 실제 경로
for (let seed = 1; seed <= 25; seed++) {
  const R = 9 + (seed % 5), C = 11 + (seed % 7), kind = ["scatter", "maze", "empty"][seed % 3], Rr = kind === "maze" ? R | 1 : R, Cc = kind === "maze" ? C | 1 : C;
  const wall = makeMaze(Rr, Cc, kind, seed), s = 1 * Cc + 1, t = (Rr - 2) * Cc + (Cc - 2);
  wall[s] = 0; wall[t] = 0;
  const g = gridGraph(wall, Rr, Cc), ref = AL.bfs(g, s), B = gridBFS(wall, Rr, Cc, [s], -1);
  c.ok(B.dist.every((d, v) => (wall[v] ? d === -1 : (ref.dist[v] === Infinity ? d === -1 : d === ref.dist[v]))), "gridBFS 거리");
  const Bt = gridBFS(wall, Rr, Cc, [s], t), Dt = gridDFS(wall, Rr, Cc, s, t);
  c.ok(Bt.found === (ref.dist[t] !== Infinity) && Dt.found === Bt.found, "도달 여부");
  if (Bt.found) {
    c.ok(Bt.path.length - 1 === ref.dist[t], "BFS 경로 = 최단");
    const okPath = (p) => p[0] === s && p[p.length - 1] === t && p.every((v, i) => !wall[v] && (i === 0 || Math.abs(Math.floor(v / Cc) - Math.floor(p[i - 1] / Cc)) + Math.abs((v % Cc) - (p[i - 1] % Cc)) === 1));
    c.ok(okPath(Bt.path) && okPath(Dt.path) && Dt.path.length >= Bt.path.length, "DFS 경로는 실제 경로이고 최단 이상");
  }
  if (kind === "maze") c.ok(Bt.found && Dt.path.length === Bt.path.length, "완전 미로에서는 경로가 하나뿐");
}
// 다중 출발: 여러 출발점을 한 번에 넣은 BFS = 출발점마다 BFS를 돌린 최솟값
for (let seed = 1; seed <= 15; seed++) {
  const R = 11, C = 17, wall = makeMaze(R, C, "scatter", seed), rr = AL.rng(seed + 100), src = [];
  while (src.length < 1 + (seed % 5)) { const v = rr.int(R * C); if (!wall[v] && !src.includes(v)) src.push(v); }
  const M = gridBFS(wall, R, C, src, -1), each = src.map((s) => gridBFS(wall, R, C, [s], -1).dist);
  c.ok(M.dist.every((d, v) => { const m = Math.min(...each.map((e) => (e[v] < 0 ? Infinity : e[v]))); return m === Infinity ? d === -1 : d === m && each[M.src[v]][v] === m; }), "다중 출발 BFS");
}
// 본문: 빈 방(15 × 25)에서 S(7,1) → T(7,23)
{
  const R = 15, C = 25, wall = makeMaze(R, C, "empty", 1), s = 7 * C + 1, t = 7 * C + 23, B = gridBFS(wall, R, C, [s], t), D = gridDFS(wall, R, C, s, t);
  const bl = B.path.length - 1, dl = D.path.length - 1;
  c.eq(bl, 22, "빈 방 BFS 22"); c.has(`BFS가 찾은 경로는 간선 ${bl}개`, "빈 방 BFS");
  c.has(`DFS가 찾은 경로는 간선 ${dl}개`, "빈 방 DFS"); c.has(`${dl}칸`, "예측 해설 DFS");
  c.has(`BFS는 ${B.order.length}칸`, "빈 방 BFS 탐색 칸"); c.has(`DFS는 ${D.order.length}칸`, "빈 방 DFS 탐색 칸");
  c.ok(D.order.length < B.order.length, "빈 방에서는 DFS가 칸을 덜 본다");
}
c.near(2000 * 310000, 6.2e8, 0, "기사 2,000명 따로"); c.has("6.2억", "6.2억");

// 섬: islandTrace = 유니온-파인드로 센 개수
for (let seed = 1; seed <= 30; seed++) {
  const R = 6 + (seed % 6), C = 8 + (seed % 9), r = AL.rng(seed), land = AL.range(R * C, () => (r() < 0.45 ? 1 : 0));
  [false, true].forEach((diag) => {
    const uf = AL.UF(R * C), it = islandTrace(land, R, C, diag);
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
      if (!land[i * C + j]) continue;
      const nb = diag ? [[0, 1], [1, -1], [1, 0], [1, 1]] : [[0, 1], [1, 0]];
      nb.forEach(([di, dj]) => { const a = i + di, b = j + dj; if (a < R && b >= 0 && b < C && land[a * C + b]) uf.union(i * C + j, a * C + b); });
    }
    const roots = new Set(); land.forEach((x, v) => x && roots.add(uf.find(v)));
    c.eq(it.count, roots.size, "섬 개수");
    c.ok(land.every((x, v) => (x ? it.lab[v] >= 0 : it.lab[v] === -1)), "섬 번호");
  });
}
{ // 본문: 기본 지도(시드 1)의 섬 개수
  const islandMap = c.fn("islandMap"), land = islandMap(10, 18, 1), a = islandTrace(land, 10, 18, false).count, b = islandTrace(land, 10, 18, true).count;
  c.has(`4방향으로 이으면 섬이 ${a}개, 8방향으로 이으면 ${b}개`, "섬 개수 본문"); c.ok(b < a, "8방향이 더 적다");
}
{ // 퀴즈: 3 × 3 체스판 모양(땅 5칸)
  const land = [1, 0, 1, 0, 1, 0, 1, 0, 1];
  c.eq([islandTrace(land, 3, 3, false).count, islandTrace(land, 3, 3, true).count], [5, 1], "퀴즈 섬");
}

// 이분 그래프: 판정 = 2색 전수 조사, 홀수 사이클은 실제 사이클
for (let seed = 1; seed <= 60; seed++) {
  const r = AL.rng(seed), n = 3 + r.int(7), edges = [];
  for (let i = 0; i < n + r.int(n); i++) { const u = r.int(n), v = r.int(n); if (u !== v && !edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u))) edges.push([u, v]); }
  const g = sortedGraph({ n, edges, directed: false }), bt = bipartiteTrace(g);
  let brute = false;
  for (let m = 0; m < 1 << n && !brute; m++) brute = g.edges.every(([u, v]) => ((m >> u) & 1) !== ((m >> v) & 1));
  c.eq(bt.ok, brute, "이분 판정");
  if (bt.ok) c.ok(g.edges.every(([u, v]) => bt.color[u] !== bt.color[v]), "두 색칠이 올바르다");
  else {
    const cy = bt.cycle, has = (u, v) => g.edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u));
    c.ok(cy.length % 2 === 1 && new Set(cy).size === cy.length && cy.every((v, i) => has(v, cy[(i + 1) % cy.length])), "홀수 사이클");
  }
}
{
  const bt = bipartiteTrace(sortedGraph({ n: 8, edges: BOOK.edges.concat([[1, 2]]), directed: false }));
  c.ok(!bt.ok && bt.cycle.map(L).sort().join("") === "ABC", "B–C를 더하면 A–B–C");
  c.eq(f5.left, bipartiteTrace(sortedGraph(BOOK)).color, "그림 12-5 색 = bipartiteTrace");
}
// 퀴즈: 길이 5 사이클은 이분이 아니다, 길이 6은 이분
c.ok(!bipartiteTrace(sortedGraph({ n: 5, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] })).ok && bipartiteTrace(sortedGraph({ n: 6, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]] })).ok, "C5와 C6");

// 비용 측정: 행렬 BFS는 V + V², 리스트 BFS는 V + 2E (연결 그래프)
[16, 64, 256].forEach((n) => [sparseGraph(n, 1), denseGraph(n, 1)].forEach((g) => {
  const ref = AL.bfs(g, 0); c.ok(ref.order.length === n, "측정용 그래프는 연결");
  c.eq(bfsScan(g, "matrix"), n + n * n, "행렬 BFS 횟수"); c.eq(bfsScan(g, "list"), n + 2 * g.edges.length, "리스트 BFS 횟수");
}));
c.ok(Math.abs(sparseGraph(1000, 2).edges.length - 2600) <= 0, "희소 그래프 E = 2.6V");

/* ---------- 퀴즈 ---------- */
{ // BFS 순서 퀴즈: S–A, S–B, A–C, B–C, B–D, C–E, D–E (S=0, A=1, B=2, C=3, D=4, E=5)
  const q = { n: 6, edges: [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 5]], directed: false }, b = AL.bfs(q, 0), names = "SABCDE";
  c.eq(b.order.map((v) => names[v]).join(""), "SABCDE", "퀴즈 BFS 순서"); c.eq(b.dist[5], 3, "퀴즈 E 거리");
  const d = AL.dfs(q, 0); c.eq(d.order.map((v) => names[v]).join(""), "SACBDE", "퀴즈 DFS 순서");
  c.has("S, A, C, B, D, E", "퀴즈 DFS 해설");
}
c.has("1,000", "파이썬 재귀 한도");
c.done();
