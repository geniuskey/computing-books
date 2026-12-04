/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 14장 최단 경로: 본문 숫자, 그림 14-1~14-3, 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node algo/scripts/check-shortest.cjs --print   그림 SVG 안쪽과 주요 숫자를 출력한다 */
const { AL, check } = require("./lib/chapter.cjs");
const r1 = (v) => +v.toFixed(1);

const BL = ["s", "t", "x", "y", "z"];
const BOOK = { n: 5, edges: [[0, 1, 10], [0, 3, 5], [1, 2, 1], [1, 3, 2], [2, 4, 4], [3, 1, 3], [3, 2, 9], [3, 4, 2], [4, 0, 7], [4, 2, 6]], directed: true };
const NEG = { n: 5, edges: [[0, 1, 2], [0, 2, 5], [2, 1, -4], [1, 3, 3], [3, 4, 2], [2, 4, 4], [4, 2, 3]], directed: true };
const fmtD = (d) => (d === Infinity ? "∞" : String(d).replace("-", "−"));

const FIGS = (function () {
  function arrow(a, b, attrs, head) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d, s = 9, w = 4.5;
    const hx = r1(b[0]), hy = r1(b[1]);
    const p = (side) => `${r1(hx - ux * s - uy * w * side)},${r1(hy - uy * s + ux * w * side)}`;
    return `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(hx - ux * s)}" y2="${r1(hy - uy * s)}" ${attrs}/><polygon points="${hx},${hy} ${p(1)} ${p(-1)}" ${head}/>`;
  }
  // 간선 하나: 반대 방향 간선이 있으면 옆으로 비켜 그리고 가중치 상자를 단다
  function wedge(g, P, [u, v, w], hot, r) {
    const has = g.edges.some(([a, b]) => a === v && b === u), a = P[u], b = P[v], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
    const off = has ? 7 : 0, ox = -uy * off, oy = ux * off;
    const p1 = [a[0] + ux * r + ox, a[1] + uy * r + oy], p2 = [b[0] - ux * (r + 1) + ox, b[1] - uy * (r + 1) + oy];
    const t = has ? 0.42 : 0.5, lx = r1(a[0] + dx * t + ox * 2.6), ly = r1(a[1] + dy * t + oy * 2.6), txt = fmtD(w);
    const line = arrow(p1, p2, hot ? 'class="s-acc" stroke-width="3.2"' : 'class="s-line" stroke-width="1.6"', hot ? 'class="f-acc"' : 'style="fill:var(--text-dim)"');
    const bw = 10 + txt.length * 7;
    return line + `<rect x="${r1(lx - bw / 2)}" y="${ly - 9}" width="${bw}" height="18" rx="4" class="f-surface s-line"/><text x="${lx}" y="${ly + 4.5}" text-anchor="middle" class="t-mono" style="font-size:12px${w < 0 ? ";fill:var(--bad)" : ""}">${txt}</text>`;
  }
  function node(p, label, sub, cls, subDy) {
    return `<circle cx="${p[0]}" cy="${p[1]}" r="20" class="${cls}"/><text x="${p[0]}" y="${p[1] + 5}" text-anchor="middle" class="t" style="font-size:15px;font-weight:700">${label}</text>` +
      (sub == null ? "" : `<text x="${p[0]}" y="${p[1] + subDy}" text-anchor="middle" class="t-acc t-mono" style="font-size:14px;font-weight:700">${sub}</text>`);
  }
  // 그림 14-1: 교과서 예와 최단 경로 트리
  function fig1() {
    const P = [[80, 150], [260, 60], [480, 60], [260, 240], [480, 240]], dj = AL.dijkstra(BOOK, 0);
    let s = BOOK.edges.map((e) => wedge(BOOK, P, e, dj.parent[e[1]] === e[0], 20)).join("");
    s += P.map((p, v) => node(p, BL[v], "d = " + dj.dist[v], v === 0 ? "f-acc-soft s-acc" : "f-ok-soft s-line", v === 0 ? 40 : p[1] < 150 ? -30 : 40)).join("");
    return { s, dj };
  }
  // 그림 14-2: 음수 간선 반례(세 정점)
  function fig2() {
    const G = { n: 3, edges: [[0, 1, 2], [0, 2, 5], [2, 1, -4]], directed: true }, P = [[70, 115], [250, 45], [250, 185]], dj = AL.dijkstra(G, 0), bf = AL.bellmanFord(G, 0), L = ["s", "a", "b"];
    let s = G.edges.map((e) => wedge(G, P, e, false, 20)).join("");
    s += P.map((p, v) => node(p, L[v], null, "f-surface s-line")).join("");
    const row = (y, title, dist, cls) => `<text x="340" y="${y}" class="t" style="font-weight:700">${title}</text>` + dist.map((d, v) => `<text x="${470 + v * 56}" y="${y}" text-anchor="middle" class="t-mono ${cls(v)}" style="font-size:14px;font-weight:700">${L[v]} = ${fmtD(d)}</text>`).join("");
    s += row(70, "다익스트라", dj.dist, (v) => (dj.dist[v] !== bf.dist[v] ? "t-acc" : ""));
    s += `<text x="340" y="94" class="t-dim" style="font-size:12px">확정 순서 ${dj.settled.map((v) => L[v]).join(" → ")}</text>`;
    s += row(150, "벨만-포드", bf.dist, () => "");
    s += `<text x="340" y="174" class="t-dim" style="font-size:12px">s → b → a = 5 + (−4) = ${bf.dist[1]}</text>`;
    return { s, dj, bf };
  }
  // 그림 14-3: 플로이드-워셜 D0과 D5
  function fig3() {
    const n = 5, D0 = AL.range(n, (i) => AL.range(n, (j) => (i === j ? 0 : Infinity)));
    BOOK.edges.forEach(([u, v, w]) => { D0[u][v] = w; });
    const D5 = AL.floyd(BOOK).dist, cw = 50, ch = 30;
    const table = (x0, title, D, hl) => `<text x="${x0}" y="22" class="t" style="font-weight:700">${title}</text>` +
      BL.map((l, j) => `<text x="${x0 + 40 + j * cw + cw / 2}" y="52" text-anchor="middle" class="t-dim" style="font-weight:700">${l}</text>`).join("") +
      D.map((row, i) => `<text x="${x0 + 18}" y="${60 + i * ch + 20}" text-anchor="middle" class="t-dim" style="font-weight:700">${BL[i]}</text>` + row.map((d, j) => {
        const on = hl && d !== D0[i][j], x = x0 + 40 + j * cw, y = 60 + i * ch;
        return `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" class="${on ? "f-ok-soft" : "f-surface"} s-line"/><text x="${x + cw / 2}" y="${y + 20}" text-anchor="middle" class="t-mono" style="font-size:13px${on ? ";font-weight:700" : ""}">${fmtD(d)}</text>`;
      }).join("")).join("");
    let s = table(10, "D⁽⁰⁾ 간선 가중치", D0, false) + table(420, "D⁽⁵⁾ 모든 쌍의 최단 거리", D5, true);
    s += arrow([320, 135], [400, 135], 'class="s-acc" stroke-width="2.5"', 'class="f-acc"') + `<text x="360" y="122" text-anchor="middle" class="t-dim" style="font-size:12px">k = s…z</text>`;
    const changed = D5.flat().filter((d, i) => d !== D0[Math.floor(i / n)][i % n]).length;
    return { s, D0, D5, changed };
  }
  return { fig1, fig2, fig3 };
})();

const c = check("shortest");
const fn = (n, d) => c.fn(n, d);
const dijkstraStates = fn("dijkstraStates"), settleState = fn("settleState"), judgeSettle = fn("judgeSettle", ["settleState"]), bellmanRounds = fn("bellmanRounds");
const floydSnapshots = fn("floydSnapshots"), makeWalls = fn("makeWalls"), astarGrid = fn("astarGrid"), bidirDijkstra = fn("bidirDijkstra"), astarGraph = fn("astarGraph");
const scaleMeasure = fn("scaleMeasure", ["bidirDijkstra", "astarGraph"]);
const R = 15, C = 25, S0 = 7 * C + 2, T0 = 7 * C + 22;
const defWalls = () => { const w = makeWalls(R, C, "scatter", 26); w[S0] = 0; w[T0] = 0; return w; };

if (process.argv[2] === "--print") {
  ["fig1", "fig2", "fig3"].forEach((f) => console.log(`\n==== ${f}\n${FIGS[f]().s}`));
  const w = defWalls();
  [0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 7, 10].forEach((k) => { const r = astarGrid(w, R, C, S0, T0, k); console.log("astar c", k, r.order.length, r.cost); });
  ["trap", "empty"].forEach((kind) => { const w2 = makeWalls(R, C, kind, 4); w2[S0] = 0; w2[T0] = 0; [0, 1, 2].forEach((k) => { const r = astarGrid(w2, R, C, S0, T0, k); console.log(kind, k, r.order.length, r.cost); }); });
  [50, 100, 200, 400, 800].forEach((n) => console.log(JSON.stringify(scaleMeasure(n, 1, 8))));
  process.exit(0);
}

const F1 = FIGS.fig1(), F2 = FIGS.fig2(), F3 = FIGS.fig3();
[F1, F2, F3].forEach((f, i) => c.ok(c.html.includes(f.s), `그림 14-${i + 1} SVG가 계산과 같다`));
c.has("그림 14-3.", "그림 번호");

/* 무작위 그래프 */
const randDir = (seed, n, p, lo, hi) => { const r = AL.rng(seed), edges = []; for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) if (u !== v && r() < p) edges.push([u, v, lo + r.int(hi - lo + 1)]); return { n, edges, directed: true }; };
// 독립 구현: 모든 단순 경로를 열거한 최단 거리(작은 그래프)
const brute = (g, s) => {
  const A = AL.range(g.n, () => []); g.edges.forEach(([u, v, w]) => { A[u].push([v, w]); if (!g.directed) A[v].push([u, w]); });
  const best = new Array(g.n).fill(Infinity), seen = new Array(g.n).fill(false);
  const go = (u, d) => { if (d < best[u]) best[u] = d; seen[u] = true; A[u].forEach(([v, w]) => { if (!seen[v]) go(v, d + w); }); seen[u] = false; };
  go(s, 0); return best;
};

for (let seed = 1; seed <= 60; seed++) {
  const g = seed % 2 ? randDir(seed, 4 + (seed % 5), 0.35, 1, 9) : AL.geoGraph(5 + (seed % 8), seed, { scale: 20 }), s = seed % g.n;
  const ref = AL.dijkstra(g, s), B = brute(g, s);
  c.eq(ref.dist, B, "AL.dijkstra = 경로 열거");
  // dijkstraStates: 마지막 상태가 AL.dijkstra와 같고, 확정 거리가 줄지 않는다
  const { states } = dijkstraStates(g, s), last = states[states.length - 1];
  c.eq(last.dist, ref.dist, "dijkstraStates 거리"); c.eq(last.done, ref.settled, "dijkstraStates 확정 순서");
  c.ok(ref.settled.every((v, i) => i === 0 || ref.dist[ref.settled[i - 1]] <= ref.dist[v]), "확정 거리는 줄지 않는다");
  c.eq(last.ok + 1, ref.pushes, "큐에 넣은 횟수 = 완화 성공 + 1"); c.eq(last.relax, ref.relax, "완화 시도 수");
  c.ok(states.every((st) => st.pq.every(([d, v]) => !st.done.includes(v) && d >= st.dist[v])), "큐에는 확정되지 않은 정점만, 낡은 항목은 더 크다");
  // judgeSettle을 따라가면 AL.dijkstra와 같은 거리가 나오고, 고른 거리는 줄지 않는다
  const settled = [];
  for (let step = 0; step < g.n; step++) {
    const res = AL.range(g.n).map((v) => [v, judgeSettle(g, s, settled, v)]), good = res.filter(([, j]) => j.ok).map(([v]) => v);
    const st = settleState(g, s, settled), cand = AL.range(g.n).filter((v) => !settled.includes(v) && st.dist[v] < Infinity);
    if (!cand.length) { c.eq(good, [], "더 고를 정점 없음"); break; }
    const m = Math.min(...cand.map((v) => st.dist[v]));
    c.eq(good, cand.filter((v) => st.dist[v] === m), "judgeSettle 정답 = 임시 거리 최소");
    c.ok(res.every(([, j]) => j.ok || j.why.length > 8), "judgeSettle 이유");
    const pick = good[(seed + step) % good.length];
    c.eq(st.dist[pick], ref.dist[pick], "고른 정점의 임시 거리 = 최단 거리");
    settled.push(pick);
  }
  c.ok(settled.every((v, i) => i === 0 || ref.dist[settled[i - 1]] <= ref.dist[v]), "직접 고른 확정 거리도 줄지 않는다");
  // 벨만-포드(장의 함수) = AL.bellmanFord, 음수 간선 포함
  const gn = { n: g.n, edges: (g.directed ? g.edges : g.edges.concat(g.edges.map(([u, v, w]) => [v, u, w]))).map(([u, v, w], i) => [u, v, i % 4 === 0 ? w - 6 : w]), directed: true };
  const b1 = bellmanRounds(gn, s), b2 = AL.bellmanFord(gn, s);
  c.eq(b1.negCycle, b2.negCycle, "bellmanRounds 음수 사이클 판정");
  if (!b1.negCycle) { c.eq(b1.dist, b2.dist, "bellmanRounds 거리"); c.eq(b1.rows.length - 1, b2.rounds, "라운드 수"); c.eq(b1.dist, brute(gn, s), "벨만-포드 = 경로 열거"); }
  else c.ok(b1.cycle.reduce((t, v, i) => t + gn.edges.filter(([a, b]) => a === v && b === b1.cycle[(i + 1) % b1.cycle.length]).reduce((m, e) => Math.min(m, e[2]), Infinity), 0) < 0, "찾은 사이클의 합은 음수");
  // 플로이드-워셜
  const F = floydSnapshots(g), fl = AL.floyd(g);
  c.eq(F.snaps[g.n], fl.dist, "floydSnapshots = AL.floyd"); c.eq(F.snaps[g.n][s], ref.dist, "플로이드 s 줄 = 다익스트라");
  F.changed.forEach((ch, k) => c.ok(ch.every(([i, j]) => i !== k && j !== k), "k의 줄과 칸은 그 단계에서 안 바뀐다"));
  // 양방향, A*(그래프)
  if (!g.directed) for (let t = 0; t < g.n; t++) { c.eq(bidirDijkstra(g, s, t).dist, ref.dist[t], "양방향 거리"); }
}
// scaleMeasure: 네 방법의 거리가 같다
for (const n of [30, 60, 120]) for (let seed = 1; seed <= 4; seed++) { const m = scaleMeasure(n, seed, 6); c.ok(m.ok, "scaleMeasure 거리 일치"); c.eq(m.full, n, "전체 다익스트라는 모두 확정"); c.ok(m.early <= m.full && m.astar <= m.early, "A* ≤ 멈춤 ≤ 전체"); }
// A* 격자: c ≤ 1이면 BFS 거리와 같다
const gridBfs = (wall, s, t) => { const dist = new Array(R * C).fill(Infinity), q = [s]; dist[s] = 0; for (let h = 0; h < q.length; h++) { const u = q[h], y = Math.floor(u / C), x = u % C; [[y - 1, x], [y + 1, x], [y, x - 1], [y, x + 1]].forEach(([a, b]) => { if (a >= 0 && a < R && b >= 0 && b < C && !wall[a * C + b] && dist[a * C + b] === Infinity) { dist[a * C + b] = dist[u] + 1; q.push(a * C + b); } }); } return dist[t]; };
for (let seed = 1; seed <= 40; seed++) {
  const w = makeWalls(R, C, seed % 3 ? "scatter" : "trap", seed), r = AL.rng(seed), s = r.int(R * C), t = r.int(R * C); w[s] = 0; w[t] = 0;
  const bd = gridBfs(w, s, t);
  [0, 0.5, 1].forEach((k) => { const a = astarGrid(w, R, C, s, t, k); c.eq(a.cost, bd, "A*(c ≤ 1) = BFS 거리"); if (a.found) c.eq(a.path.length - 1, a.cost, "경로 길이"); });
  [2, 5].forEach((k) => { const a = astarGrid(w, R, C, s, t, k); c.ok(a.cost >= bd && (bd === Infinity || a.cost <= k * bd), "부풀린 A*는 최단의 c배 이내"); });
  const a0 = astarGrid(w, R, C, s, t, 0), a1 = astarGrid(w, R, C, s, t, 1); c.ok(a1.order.length <= a0.order.length, "A*는 다익스트라보다 적게 살핀다");
}

/* 본문 숫자 */
const dj = F1.dj;
c.eq(dj.dist, [0, 8, 9, 5, 7], "교과서 예 거리"); c.has("s 0, y 5, z 7, t 8, x 9", "거리 본문");
c.eq(dj.settled.map((v) => BL[v]).join(", "), "s, y, z, t, x", "확정 순서"); c.has("확정 순서는 s, y, z, t, x", "확정 순서 본문");
c.has("5 + 3 = 8", "s → y → t"); c.has("s → y → t → x(9)", "x 경로");
c.eq(AL.path(dj.parent, 2).map((v) => BL[v]).join(""), "sytx", "x 경로 복원");
c.has("정점 5개, 방향 간선 10개", "그래프 크기"); c.eq(BOOK.edges.length, 10, "간선 10개");
{ const st = dijkstraStates(BOOK, 0).states, last = st[st.length - 1]; c.eq(last.ok + 1, AL.dijkstra(BOOK, 0).pushes, "큐 넣기"); }
// 비용 추정
const lg = Math.log2(50000); c.ok(Math.abs(lg - 15.6) < 0.05, "log2 50000 ≈ 15.6"); c.has("log₂ 50,000(≈ 15.6)", "log 본문");
const ops = (50000 + 260000) * lg; c.ok(Math.abs(ops / 1e4 - 480) < 10, "약 480만"); c.has("≈ 480만", "480만"); c.has("약 5 ms", "5 ms"); c.near(ops / 1e9 * 1000, 4.84, 0.02, "약 5 ms");
c.has("간선이 260,000개", "방향 간선 수"); c.eq(130000 * 2, 260000, "도로 130,000 × 2");
c.has("50,000 × 260,000 = 1.3 × 10¹⁰", "VE"); c.eq(50000 * 260000, 1.3e10, "VE 값"); c.has("13초", "13초");
c.has("V³ = 1.25 × 10¹⁴", "V³"); c.eq(50000 ** 3, 1.25e14, "V³ 값"); c.near(1.25e14 / 1e9 / 3600, 34.7, 0.05, "약 35시간"); c.has("약 35시간", "35시간");
c.has("25억 칸", "표 크기"); c.eq(50000 ** 2, 2.5e9, "25억");
// 음수 간선
c.eq([F2.dj.dist[1], F2.bf.dist[1]], [2, 1], "반례 a = 2 vs 1"); c.has("5 − 4 = 1", "반례 본문");
{ const d = AL.dijkstra(NEG, 0).dist, b = AL.bellmanFord(NEG, 0).dist; c.eq([d[1], d[3], d[4]], [2, 5, 7], "NEG 다익스트라"); c.eq([b[1], b[3], b[4]], [1, 4, 6], "NEG 벨만-포드"); c.eq(AL.range(5).filter((v) => d[v] !== b[v]), [1, 3, 4], "틀린 정점 a, c, d"); c.has("c = 5", "c 5"); c.has("d = 7", "d 7"); c.has("a = 1, c = 4, d = 6", "정답"); }
{ const cyc = { n: 5, edges: NEG.edges.map((e, i) => (i === 6 ? [4, 2, -5] : e)), directed: true }; c.ok(AL.bellmanFord(cyc, 0).negCycle, "d → b = −5이면 음수 사이클"); const g1 = (w) => ({ n: 5, edges: NEG.edges.map((e, i) => (i === 6 ? [4, 2, w] : e)), directed: true }); c.ok(!AL.bellmanFord(g1(-1), 0).negCycle && AL.bellmanFord(g1(-2), 0).negCycle, "−2부터 음수 사이클"); c.eq(-4 + 3 + 2 + -2, -1, "사이클 합"); c.has("−2 이하로", "−2 본문"); c.has("b → a → c → d → b(−4 + 3 + 2 + w)", "사이클 본문"); }
{ const g2 = (w) => ({ n: 5, edges: NEG.edges.map((e, i) => (i === 2 ? [2, 1, w] : e)), directed: true }); c.ok(AL.dijkstra(g2(-3), 0).dist[1] === AL.bellmanFord(g2(-3), 0).dist[1], "b → a = −3이면 같다"); c.ok(AL.dijkstra(g2(-4), 0).dist[1] !== AL.bellmanFord(g2(-4), 0).dist[1], "−4면 다르다"); }
// 벨만-포드 표
{ const b = bellmanRounds(NEG, 0); c.eq(b.rows.length - 1, 2, "음수 간선 예는 2라운드에 끝"); c.eq(b.rows[1], b.rows[2], "1라운드 만에 값이 맞다"); c.eq(b.rows[1], AL.bellmanFord(NEG, 0).dist, "1라운드 값 = 정답"); c.has("1라운드 만에 값이 다 맞고, 2라운드에서", "본문"); }
{ const SLOW = { n: 5, edges: [[3, 4, 2], [2, 3, 1], [1, 2, 3], [0, 1, 2]], directed: true }, b = bellmanRounds(SLOW, 0); c.eq(b.rows.slice(1, 5).map((r) => r.filter((d) => d < Infinity).length), [2, 3, 4, 5], "한 라운드에 한 칸씩"); c.eq(b.rows.length - 1, 5, "4라운드 + 바뀐 것 없음 확인"); c.has("V − 1 = 4라운드", "본문"); }
{ const cyc = { n: 5, edges: NEG.edges.map((e, i) => (i === 6 ? [4, 2, -5] : e)), directed: true }, b = bellmanRounds(cyc, 0); c.ok(b.negCycle, "표: 음수 사이클"); c.eq(b.cycle.slice().sort(), [1, 2, 3, 4], "사이클 b, a, c, d"); }
// 플로이드
{ const F = floydSnapshots(BOOK), cnt = F.changed.map((x) => x.length); c.eq(cnt.indexOf(Math.max(...cnt)), 3, "y 단계에 가장 많이 바뀐다"); c.has("y를 허락하는 단계에 가장 많은 칸이 바뀐다", "본문"); c.eq(F.snaps[5][0], dj.dist, "s 줄 = 그림 14-1"); }
// A*
const W = defWalls(), aD = astarGrid(W, R, C, S0, T0, 0), aA = astarGrid(W, R, C, S0, T0, 1);
c.eq(aA.cost, aD.cost, "기본 지도 c = 1 최단"); c.has(`다익스트라는 ${aD.order.length}칸, A*는 ${aA.order.length}칸`, "whatif 숫자"); c.ok(aD.order.length >= 200 && aD.order.length < 1000, "수백 개");
[2, 3, 5].forEach((k) => c.ok(astarGrid(W, R, C, S0, T0, k).cost > aD.cost, `c = ${k}이면 기본 지도에서 최단 아님`));
[2, 3, 5].forEach((k) => c.ok(astarGrid(W, R, C, S0, T0, k).order.length < aA.order.length, `c = ${k}이면 더 적게 살핀다`));
[[1, aA], [2, astarGrid(W, R, C, S0, T0, 2)], [5, astarGrid(W, R, C, S0, T0, 5)]].forEach(([k, a]) => c.has(`c = ${k}${k === 1 ? '이면' : '면'} ${a.order.length}칸${k === 1 ? '을 살펴' : '에'} 길이 ${a.cost}`, `A* c = ${k} 본문`));
// 도로망 크기
{ const m = scaleMeasure(400, 1, 8), f = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1)); c.eq(m.full, 400, "전체 400"); c.ok(m.ok, "400 거리 일치");
  c.has(`평균 ${f(m.early)}개, 양방향 탐색은 ${f(m.bidir)}개, 직선거리 휴리스틱의 A*는 ${f(m.astar)}개`, "도로망 400 본문"); }
// 퀴즈
c.ok(10 > 6 && 10 + 1 * 10 === 20 && 6 + 3 * 10 === 36, "퀴즈 2: 10 대 6이 20 대 36으로 뒤집힌다"); c.has("20 대 36", "퀴즈 2 본문");
c.near(2000 * 10000 * Math.log2(2000) / 1e8, 2.2, 0.02, "퀴즈 7: 2.2 × 10⁸"); c.ok(Math.abs(Math.log2(2000) - 11) < 0.05, "log2 2000 ≈ 11"); c.eq(2000 ** 3, 8e9, "퀴즈 7 V³");
c.done();
