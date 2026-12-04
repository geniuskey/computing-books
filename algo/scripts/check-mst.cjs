/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 15장 최소 신장 트리: 본문 숫자, 그림, 장 안의 계산 함수를 다시 계산해 확인한다.
   node algo/scripts/check-mst.cjs           검사
   node algo/scripts/check-mst.cjs --inject  그림 SVG를 다시 만들어 장에 써 넣는다(원고를 고칠 때만) */
const fs = require("node:fs");
const path = require("node:path");
const { AL, check } = require("./lib/chapter.cjs");

const BOOK = { n: 8, xy: [[0.06, 0.36], [0.3, 0.08], [0.6, 0.06], [0.92, 0.18], [0.1, 0.9], [0.36, 0.56], [0.64, 0.64], [0.93, 0.86]], edges: [[0, 1, 4], [0, 4, 15], [0, 5, 16], [1, 2, 6], [1, 5, 3], [2, 3, 5], [2, 5, 8], [2, 6, 11], [3, 6, 14], [3, 7, 10], [4, 5, 2], [4, 6, 13], [5, 6, 1], [6, 7, 12]] };
const RING = { n: 4, xy: [[0.2, 0.2], [0.8, 0.2], [0.8, 0.85], [0.2, 0.85]], edges: [[0, 1, 2], [1, 2, 2], [2, 3, 2], [3, 0, 3]] };
const NM = (v) => String.fromCharCode(65 + v);
const r1 = (v) => +v.toFixed(1);

/* ---------- 그림 생성기 ---------- */
function svgGraph(g, o) {
  const X = (x) => r1(o.x0 + x * o.w), Y = (y) => r1(o.y0 + y * o.h), names = o.names || NM;
  let s = "";
  g.edges.forEach(([u, v], id) => { const st = o.edge(id); s += `<path d="M${X(g.xy[u][0])} ${Y(g.xy[u][1])}L${X(g.xy[v][0])} ${Y(g.xy[v][1])}" ${st}/>`; });
  g.edges.forEach(([u, v, w], id) => {
    const mx = r1((X(g.xy[u][0]) + X(g.xy[v][0])) / 2), my = r1((Y(g.xy[u][1]) + Y(g.xy[v][1])) / 2);
    s += `<rect x="${r1(mx - 13)}" y="${r1(my - 10)}" width="26" height="20" rx="5" class="f-elev s-line"/><text x="${mx}" y="${r1(my + 4.5)}" text-anchor="middle" class="t-mono"${o.bold && o.bold(id) ? ' style="font-weight:700"' : ""}>${w}</text>`;
  });
  for (let v = 0; v < g.n; v++) s += `<circle cx="${X(g.xy[v][0])}" cy="${Y(g.xy[v][1])}" r="17" ${o.node(v)}/><text x="${X(g.xy[v][0])}" y="${r1(Y(g.xy[v][1]) + 5)}" text-anchor="middle" class="t" style="font-weight:700${o.nodeText ? o.nodeText(v) : ""}">${names(v)}</text>`;
  return s;
}
function fig1() {
  const mst = new Set(AL.kruskal(BOOK).edges);
  return `<svg viewBox="0 0 800 330" role="img" aria-label="정점 여덟 개와 간선 열네 개의 가중치 그래프에서 최소 신장 트리 간선 일곱 개를 굵게 표시한 그림">` +
    svgGraph(BOOK, { x0: 70, y0: 30, w: 660, h: 270, edge: (id) => (mst.has(id) ? 'class="s-acc" style="stroke-width:5"' : 'class="s-line" stroke-dasharray="5 4"'), node: () => 'class="f-surface s-line"', bold: (id) => mst.has(id) }) + `</svg>`;
}
function fig2() {
  const S = new Set([2, 3, 7]), cross = BOOK.edges.map((e, id) => id).filter((id) => S.has(BOOK.edges[id][0]) !== S.has(BOOK.edges[id][1]));
  const best = cross.reduce((a, b) => (BOOK.edges[b][2] < BOOK.edges[a][2] ? b : a));
  return `<svg viewBox="0 0 800 330" role="img" aria-label="정점 C, D, H를 한 편으로 둔 컷과 그 컷을 건너는 간선 다섯 개, 그중 가장 가벼운 B–C 간선">` +
    `<path d="M430 18 C520 40 560 150 640 200 C700 240 760 250 790 252" fill="none" class="s-line" stroke-dasharray="3 5"/><text x="780" y="34" text-anchor="end" class="t-dim">S = {C, D, H}</text>` +
    svgGraph(BOOK, { x0: 70, y0: 30, w: 660, h: 270, edge: (id) => (id === best ? 'class="s-acc" style="stroke-width:5"' : cross.includes(id) ? 'style="stroke:var(--warn);stroke-width:2.5" stroke-dasharray="7 4"' : 'class="s-line"'), node: (v) => (S.has(v) ? 'style="fill:var(--c2)"' : 'style="fill:var(--c1)"'), nodeText: () => ";fill:var(--on-accent)", bold: (id) => id === best }) + `</svg>`;
}
function fig3() {
  // 압축 전: 0 ← 1 ← 3 ← 6 ← 7, 0 ← 2, 1 ← 4, 3 ← 5. find(6) 뒤에는 1, 3, 6이 0을 가리킨다.
  const before = [0, 0, 0, 1, 1, 3, 3, 6], after = before.slice();
  [6, 3, 1].forEach((v) => { after[v] = 0; });
  const draw = (par, ox, title, hot) => {
    const kids = par.map(() => []); par.forEach((p, v) => { if (p !== v) kids[p].push(v); });
    const x = [], d = []; let next = 0;
    const place = (v, dep) => { d[v] = dep; if (!kids[v].length) { x[v] = next++; return; } kids[v].forEach((c) => place(c, dep + 1)); x[v] = (x[kids[v][0]] + x[kids[v][kids[v].length - 1]]) / 2; };
    place(0, 0);
    const X = (i) => r1(ox + 30 + (i / Math.max(1, next - 1)) * 280), Y = (k) => 70 + k * 56;
    let s = `<text x="${ox + 170}" y="28" text-anchor="middle" class="t" style="font-weight:700">${title}</text>`;
    par.forEach((p, v) => { if (p !== v) s += `<path d="M${X(x[v])} ${Y(d[v]) - 16}L${X(x[p])} ${Y(d[p]) + 16}" ${hot.includes(v) ? 'class="s-acc" style="stroke-width:3"' : 'class="s-line"'} marker-end="url(#m15a)"/>`; });
    par.forEach((p, v) => { s += `<circle cx="${X(x[v])}" cy="${Y(d[v])}" r="16" class="${v === 0 ? "f-acc2-soft" : hot.includes(v) ? "f-acc-soft" : "f-surface"} s-line"/><text x="${X(x[v])}" y="${Y(d[v]) + 5}" text-anchor="middle" class="t-mono" style="font-weight:700">${v}</text>`; });
    return s;
  };
  return `<svg viewBox="0 0 800 330" role="img" aria-label="find(6) 전후의 유니온-파인드 트리. 압축 뒤에는 6, 3, 1이 루트 0을 직접 가리킨다">` +
    `<defs><marker id="m15a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="f-acc2-soft s-line"/></marker></defs>` +
    draw(before, 30, "find(6) 전: 세 번 올라간다", [6, 3, 1]) + `<path d="M380 160H420" class="s-line" marker-end="url(#m15a)"/>` + draw(after, 440, "find(6) 뒤: 모두 루트를 가리킨다", [6, 3, 1]) + `</svg>`;
}
function fig4() {
  const mst = new Set(AL.kruskal(RING).edges), d = AL.dijkstra(RING, 0), spt = new Set();
  for (let v = 1; v < 4; v++) spt.add(RING.edges.findIndex(([a, b, w]) => ((a === d.parent[v] && b === v) || (b === d.parent[v] && a === v)) && d.dist[d.parent[v]] + w === d.dist[v]));
  const sum = (S) => [...S].reduce((t, id) => t + RING.edges[id][2], 0), names = (v) => "sabc"[v];
  const mstDist = AL.dijkstra({ n: 4, edges: [...mst].map((id) => RING.edges[id]) }, 0).dist;
  const part = (S, ox, title, foot) => `<text x="${ox + 160}" y="24" text-anchor="middle" class="t" style="font-weight:700">${title}</text>` +
    svgGraph(RING, { x0: ox, y0: 26, w: 320, h: 240, names, edge: (id) => (S.has(id) ? 'class="s-acc" style="stroke-width:5"' : 'class="s-line" stroke-dasharray="5 4"'), node: () => 'class="f-surface s-line"', bold: (id) => S.has(id) }) +
    `<text x="${ox + 160}" y="318" text-anchor="middle" class="t-dim">${foot}</text>`;
  return `<svg viewBox="0 0 800 330" role="img" aria-label="네 점 고리에서 최소 신장 트리와 s에서 시작한 최단 경로 트리 비교">` +
    part(mst, 20, "최소 신장 트리", `총 무게 ${sum(mst)} · s → c ${mstDist[3]}`) + part(spt, 440, "s의 최단 경로 트리", `총 무게 ${sum(spt)} · s → c ${d.dist[3]}`) + `</svg>`;
}
const FIGS = [fig1, fig2, fig3, fig4];

if (process.argv.includes("--inject")) {
  const file = path.join(__dirname, "../chapters/mst.html");
  let html = fs.readFileSync(file, "utf8");
  FIGS.forEach((f, i) => {
    const re = new RegExp(`(<figure class="diagram">\\s*)(?:<!--FIG${i + 1}-->|<svg(?:(?!<figcaption)[\\s\\S])*?</svg>)(\\s*<figcaption><b>그림 15-${i + 1}\\.)`);
    html = html.replace(re, (m, a, b) => a + f() + b);
  });
  fs.writeFileSync(file, html);
  console.log("figures injected");
  process.exit(0);
}

const c = check("mst");
FIGS.forEach((f, i) => c.ok(c.html.includes(f()), `그림 15-${i + 1}이 생성기와 같다`));

/* ---------- 본문 숫자: 그림 15-1 그래프 ---------- */
const kr = AL.kruskal(BOOK);
c.eq(kr.weight, 31, "MST 무게 31");
c.has("총 31이다", "그림 15-1 설명");
c.eq(kr.edges.map((id) => BOOK.edges[id][2]), [1, 2, 3, 4, 5, 6, 10], "크루스칼이 고르는 순서");
c.has("F–G(1), E–F(2), B–F(3), A–B(4), C–D(5), B–C(6)", "크루스칼 진행");
{ // 전수 탐색: 신장 트리 개수와 최소 무게
  const m = BOOK.edges.length; let count = 0, best = Infinity, nBest = 0;
  for (let mask = 0; mask < 1 << m; mask++) {
    let bits = 0; for (let i = 0; i < m; i++) if ((mask >> i) & 1) bits++;
    if (bits !== 7) continue;
    const uf = AL.UF(8); let ok = true, w = 0;
    for (let i = 0; i < m && ok; i++) if ((mask >> i) & 1) { ok = uf.union(BOOK.edges[i][0], BOOK.edges[i][1]); w += BOOK.edges[i][2]; }
    if (!ok) continue;
    count++; if (w < best) { best = w; nBest = 1; } else if (w === best) nBest++;
  }
  c.eq([count, best, nBest], [803, 31, 1], "신장 트리 803개, 최소 31 하나");
  c.has("803가지", "도입"); c.has("신장 트리 803개", "그림 설명");
  // 행렬-트리 정리로 한 번 더(라플라시안 소행렬식)
  const Lm = AL.range(7, () => new Array(7).fill(0));
  BOOK.edges.forEach(([u, v]) => { [[u, u, 1], [v, v, 1], [u, v, -1], [v, u, -1]].forEach(([a, b, x]) => { if (a < 7 && b < 7) Lm[a][b] += x; }); });
  let det = 1; const A = Lm.map((r) => r.slice());
  for (let i = 0; i < 7; i++) { let p = i; for (let r = i + 1; r < 7; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; if (p !== i) det = -det; det *= A[i][i]; for (let r = i + 1; r < 7; r++) { const f = A[r][i] / A[i][i]; for (let k = i; k < 7; k++) A[r][k] -= f * A[i][k]; } }
  c.near(det, 803, 1e-6, "행렬-트리 정리");
}
c.eq(Math.pow(8, 6), 262144, "케일리 n=8"); c.has("262,144개", "케일리");
{ // 그림 15-2 컷
  const S = new Set([2, 3, 7]), cross = BOOK.edges.filter(([u, v]) => S.has(u) !== S.has(v)).map(([u, v, w]) => `${NM(u)}–${NM(v)}(${w})`);
  c.eq(cross, ["B–C(6)", "C–F(8)", "C–G(11)", "D–G(14)", "G–H(12)"], "컷을 건너는 간선");
  c.has("B–C(6), C–F(8), C–G(11), D–G(14), G–H(12) 다섯 개", "그림 15-2");
  c.ok(kr.edges.includes(3), "B–C는 MST에");
  c.eq(BOOK.edges.map((e) => e[2]).sort((a, b) => a - b).indexOf(6), 5, "6은 여섯 번째로 가벼움");
}
{ // 프림 순서
  const p = AL.prim(BOOK, 0); c.eq(p.order.map(NM).join(", "), "A, B, F, G, E, C, D, H", "프림 순서"); c.has("A, B, F, G, E, C, D, H 순서로", "프림");
}
{ // 최단 경로 트리와 거리
  const sptEdges = c.fn("sptEdges"), treeDist = c.fn("treeDist");
  const s = sptEdges(BOOK, 0), w = AL.sum(s.ids.map((id) => BOOK.edges[id][2]));
  c.eq(w, 33, "A의 최단 경로 트리 무게"); c.has("총 무게가 33으로", "예측 해설");
  c.ok(s.ids.includes(13) && !s.ids.includes(9), "G–H를 쓰고 D–H는 안 씀");
  c.eq(treeDist(BOOK, kr.edges, 0)[7], 25, "MST를 따라 A→H"); c.eq(s.dist[7], 20, "A→H 최단");
  c.has("A–B–C–D–H로 25", "MST 길"); c.has("A–B–F–G–H로 20", "최단 길");
  const r = sptEdges(RING, 0); c.eq([AL.kruskal(RING).weight, AL.sum(r.ids.map((id) => RING.edges[id][2])), r.dist[3]], [6, 7, 3], "고리 예");
  // s–c를 10으로 올리면 두 트리가 같다
  const R2 = { n: 4, edges: RING.edges.map((e, i) => (i === 3 ? [e[0], e[1], 10] : e)) };
  c.eq(new Set(sptEdges(R2, 0).ids), new Set(AL.kruskal(R2).edges), "고리에서 s–c = 10이면 같은 트리");
}

/* ---------- 비용 어림 ---------- */
c.near(130000 * Math.log2(130000) / 1e6, 2.2, 0.05, "130,000 log 130,000 ≈ 220만"); c.has("약 130,000 × log₂ 130,000 ≈ 220만 번", "크루스칼 비용");
c.eq(30000 * 29999 / 2, 449985000, "완전 그래프 간선 수"); c.has("449,985,000개", "간선 수");
c.near(449985000 * Math.log2(449985000), 1.3e10, 0.05e10, "정렬 비교"); c.has("1.3×10¹⁰번", "정렬 비교");
c.has("약 V² = 9×10⁸번", "배열 프림");
c.ok(Math.floor(Math.log2(50000)) === 15, "log₂ 50,000의 바닥 15"); c.has("트리 높이는 15 이하", "크기 기준 높이");
c.eq(20000 * 19999 / 2, 199990000, "퀴즈: 약 2억 간선"); c.has("약 2억 개", "퀴즈");

/* ---------- 유니온-파인드 ---------- */
const ufOps = c.fn("ufOps"), ufRun = c.fn("ufRun"), ufHeight = c.fn("ufHeight");
{
  const steps = (n, kind, rule, cp) => ufRun(n, ufOps(n, kind, 1), rule, cp, false).steps;
  c.eq(steps(16, "chain", "naive", false), 120, "n=16 사슬 그냥 붙이기 120"); c.has("그냥 붙이기는 120번, 크기 기준은 28번", "본문");
  c.eq(steps(16, "chain", "size", false), 28, "크기 기준 28");
  c.eq(steps(4096, "chain", "naive", false), 8386560, "4,096 사슬 그냥"); c.eq(steps(4096, "chain", "size", false), 8188, "4,096 사슬 크기");
  c.has("그냥 붙이기가 8,386,560번, 크기 기준이 8,188번", "홈 숫자");
  c.eq(steps(4096, "tour", "size", false), 32742, "토너먼트 4,096 크기"); c.eq(steps(4096, "tour", "size", true), 14308, "토너먼트 압축");
  c.has("경로 압축 없이 32,742번, 경로 압축을 켜면 14,308번", "본문");
  const chainN = ufRun(16, ufOps(16, "chain", 1).slice(0, 15), "naive", false, true);
  c.eq(ufHeight(chainN.hist[14].parent), 15, "사슬 높이 15");
  c.eq(ufRun(16, ufOps(16, "chain", 1).slice(0, 15).concat([["f", 0]]), "naive", false, false).steps, 15, "find(0) 15번");
  c.eq(ufRun(16, ufOps(16, "chain", 1).slice(0, 15).concat([["f", 0]]), "size", false, false).steps - ufRun(16, ufOps(16, "chain", 1).slice(0, 15), "size", false, false).steps, 1, "크기 기준 find(0) 1번");
  // AL.UF와 같은 셈인지(독립 구현 비교): 그냥 붙이기·크기 기준, 압축 있고 없음
  for (const kind of ["chain", "tour", "rand"]) for (const [rule, rk] of [["naive", false], ["size", true]]) for (const cp of [false, true]) {
    const n = 300, ops = ufOps(n, kind, 3), uf = AL.UF(n, { rank: rk, compress: cp });
    ops.forEach((op) => (op[0] === "u" ? uf.union(op[1], op[2]) : uf.find(op[1])));
    c.eq(ufRun(n, ops, rule, cp, false).steps, uf.steps, `AL.UF와 같은 단계 수 ${kind} ${rule} ${cp}`);
  }
  // 크기·랭크 기준 높이 ≤ log₂ n (토너먼트에서 정확히 log₂ n)
  for (const n of [16, 64, 1024]) for (const rule of ["size", "rank"]) {
    const ops = ufOps(n, "tour", 1).slice(0, n - 1), h = ufHeight(ufRun(n, ops, rule, false, true).hist[n - 2].parent);
    c.eq(h, Math.log2(n), `토너먼트 높이 ${n} ${rule}`);
  }
  for (let seed = 1; seed <= 30; seed++) { const n = 200, ops = ufOps(n, "rand", seed).slice(0, n - 1); for (const rule of ["size", "rank"]) c.ok(ufHeight(ufRun(n, ops, rule, false, true).hist[n - 2].parent) <= Math.log2(n), "무작위 높이 상한"); }
  c.eq(Math.log2(1024), 10, "퀴즈: 1,024 → 10");
}

/* ---------- 장 안의 계산 함수 검증 ---------- */
{
  const kruskalSteps = c.fn("kruskalSteps"), primSteps = c.fn("primSteps"), crossing = c.fn("crossing"), cutAll = c.fn("cutPropertyAll", ["crossing"]);
  const nextEdges = c.fn("nextEdges"), judge = c.fn("judgeEdge", ["nextEdges"]), forestLayout = c.fn("forestLayout");
  for (let seed = 1; seed <= 40; seed++) {
    const g = AL.geoGraph(6 + (seed % 7), seed, { k: 3, scale: 20 });
    const ks = kruskalSteps(g), ak = AL.kruskal(g);
    c.eq(ks.taken, ak.edges, "kruskalSteps = AL.kruskal");
    // 숲 상태: 마지막 부모 배열이 AL.UF(크기+압축) 재생과 같은 집합을 만든다
    const last = ks.steps[ks.steps.length - 1].parent, root = (x) => { while (last[x] !== x) x = last[x]; return x; };
    const uf = AL.UF(g.n); ak.edges.forEach((id) => uf.union(g.edges[id][0], g.edges[id][1]));
    c.ok(AL.range(g.n).every((u) => AL.range(g.n).every((v) => (root(u) === root(v)) === uf.same(u, v))), "숲의 집합");
    const ps = primSteps(g, seed % g.n), ap = AL.prim(g, seed % g.n);
    c.eq(ps.chosen, ap.edges, "primSteps = AL.prim"); c.eq(ps.weight, ak.weight, "프림 무게 = 크루스칼 무게");
    c.eq(ps.pops - ps.stale, g.n - 1, "꺼낸 횟수 − 낡은 항목 = V − 1");
    const all = cutAll(g); c.eq(all.holds, all.cuts, "모든 컷에서 컷 성질");
    // 직접 해보기 판정: 정답만 따라가면 MST 무게가 된다(크루스칼·프림)
    for (const mode of ["kruskal", "prim"]) {
      const ch = []; let guard = 0;
      while (guard++ < 50) { const nx = nextEdges(g, ch, mode, 0, []); if (!nx.length) break; c.ok(judge(g, ch, mode, 0, [], nx[0]).ok, "정답은 맞다"); ch.push(nx[0]); }
      c.eq(AL.sum(ch.map((id) => g.edges[id][2])), ak.weight, `${mode} 판정으로 만든 트리 무게`);
      c.eq(ch.length, g.n - 1, "V − 1개");
    }
    // 틀린 선택은 틀리다고 판정: 크루스칼에서 사이클을 만드는 간선
    const ch2 = ak.edges.slice(0, 3), bad = AL.range(g.edges.length).find((id) => !ch2.includes(id) && (() => { const u = AL.UF(g.n); ch2.forEach((e) => u.union(g.edges[e][0], g.edges[e][1])); return u.same(g.edges[id][0], g.edges[id][1]); })());
    if (bad != null) c.ok(!judge(g, ch2, "kruskal", 0, [], bad).ok, "사이클 간선은 틀림");
    // 컷 문제: 정답 집합 = 건너는 간선 중 최소
    const side = AL.range(g.n, (v) => (v * 7 + seed) % 3 === 0 ? 1 : 0);
    if (side.some((x) => x) && side.some((x) => !x)) c.eq(nextEdges(g, [], "cut", 0, side), crossing(g, side).lightest, "컷 문제 정답");
    const L = forestLayout(last); c.ok(L.roots.length === g.n - ak.edges.length, "숲 루트 수");
  }
  const all = cutAll(BOOK); c.eq(all.cuts, 127, "정점 8개 컷 127가지"); c.has("127가지", "모든 컷");
}
{ // 클러스터링: 간격 = 서로 다른 구역 사이 최소 거리(전수), 그리고 무작위 나누기보다 크거나 같다
  const storePoints = c.fn("storePoints"), mstClusters = c.fn("mstClusters");
  for (let seed = 1; seed <= 10; seed++) {
    const pts = storePoints(30, seed);
    for (const k of [2, 3, 4, 6]) {
      const r = mstClusters(pts, k), D = (i, j) => Math.round(Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) * 2000);
      let gap = Infinity; for (let i = 0; i < 30; i++) for (let j = i + 1; j < 30; j++) if (r.label[i] !== r.label[j]) gap = Math.min(gap, D(i, j));
      c.eq(gap, r.spacing, "간격 = 구역 사이 최소 거리");
      c.eq(new Set(r.label).size, k, "구역 수");
      const rr = AL.rng(seed * 10 + k);
      for (let t = 0; t < 20; t++) { const lab = AL.range(30, (i) => (i < k ? i : rr.int(k))); let g2 = Infinity; for (let i = 0; i < 30; i++) for (let j = i + 1; j < 30; j++) if (lab[i] !== lab[j]) g2 = Math.min(g2, D(i, j)); c.ok(g2 <= r.spacing, "무작위 나누기보다 간격이 작지 않다"); }
    }
  }
}
c.done();
