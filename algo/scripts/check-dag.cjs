/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 13장 위상 정렬과 강한 연결 요소: 본문 숫자, 그림 13-1~13-3, 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node algo/scripts/check-dag.cjs --print   그림 SVG 안쪽과 주요 숫자를 출력한다 */
const { AL, check } = require("./lib/chapter.cjs");
const r1 = (v) => +v.toFixed(1);
const L = (v) => String.fromCharCode(65 + v);

const COURSE = ["프로그래밍 기초", "이산수학", "자료구조", "컴퓨터 구조", "알고리즘", "운영체제", "데이터베이스", "컴파일러"];
const CG = { n: 8, edges: [[0, 2], [0, 3], [1, 2], [1, 4], [2, 4], [2, 5], [2, 6], [3, 5], [3, 7], [4, 7]], directed: true };
const TASKS = [["A", "요구 정리", 3, []], ["B", "디자인", 4, [0]], ["C", "서버 API", 6, [0]], ["D", "앱 화면", 5, [1]], ["E", "연동", 3, [2, 3]], ["F", "테스트", 4, [4]], ["G", "문서", 2, [2]], ["H", "출시", 1, [5, 6]]];
const SG = { n: 9, edges: [[0, 1], [1, 2], [2, 0], [1, 3], [2, 6], [3, 4], [4, 5], [5, 3], [5, 6], [6, 7], [7, 8], [8, 6]], directed: true };
const BUILD = ["util.h", "parse.h", "parse.c", "eval.c", "main.c", "test.c", "parse.o", "eval.o", "main.o", "test.o", "app", "tests"];
const BG = { n: 12, edges: [[0, 6], [0, 7], [1, 6], [1, 8], [1, 9], [2, 6], [3, 7], [4, 8], [5, 9], [6, 10], [6, 11], [7, 10], [7, 11], [8, 10], [9, 11]], directed: true };

const FIGS = (function () {
  function arrow(a, b, attrs, head) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d, s = 9, w = 4.5;
    const hx = r1(b[0]), hy = r1(b[1]);
    const p = (side) => `${r1(hx - ux * s - uy * w * side)},${r1(hy - uy * s + ux * w * side)}`;
    return `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(hx - ux * s)}" y2="${r1(hy - uy * s)}" ${attrs}/><polygon points="${hx},${hy} ${p(1)} ${p(-1)}" ${head}/>`;
  }
  const clipC = (a, b, r) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); return [[a[0] + (dx / d) * r, a[1] + (dy / d) * r], [b[0] - (dx / d) * r, b[1] - (dy / d) * r]]; };
  // 그림 13-1: 선수 과목 DAG를 깊이별 열에 놓는다
  function fig1() {
    const depth = new Array(CG.n).fill(0), t = AL.topo(CG);
    t.order.forEach((u) => CG.edges.forEach(([a, b]) => { if (a === u) depth[b] = Math.max(depth[b], depth[u] + 1); }));
    const cols = AL.range(4, (d) => AL.range(CG.n).filter((v) => depth[v] === d)), pos = [], W = 116, H = 34;
    cols.forEach((vs, d) => vs.forEach((v, i) => { pos[v] = [40 + d * 200, r1(130 + (i - (vs.length - 1) / 2) * 80)]; }));
    let s = CG.edges.map(([u, v]) => arrow([pos[u][0] + W, pos[u][1]], [pos[v][0] - 2, pos[v][1]], 'class="s-line" stroke-width="1.8"', 'class="t-dim" style="fill:var(--text-dim)"')).join("");
    s += pos.map((p, v) => `<rect x="${p[0]}" y="${p[1] - H / 2}" width="${W}" height="${H}" rx="8" class="f-elev s-line"/><text x="${p[0] + W / 2}" y="${p[1] + 5}" text-anchor="middle" class="t" style="font-size:13px;font-weight:700">${COURSE[v]}</text>`).join("");
    s += AL.range(4).map((d) => `<text x="${40 + d * 200 + W / 2}" y="250" text-anchor="middle" class="t-dim">${d + 1}학기</text>`).join("");
    return { s, depth, pos };
  }
  // 그림 13-2: 프로젝트 일정의 ES/EF/LS/LF와 임계 경로
  function fig2() {
    const cp = critical(TASKS), W = 104, H = 58, depth = TASKS.map(() => 0);
    TASKS.forEach((t, i) => t[3].forEach((p) => { depth[i] = Math.max(depth[i], depth[p] + 1); }));
    const Y = { A: 140, B: 70, C: 210, D: 70, G: 230, E: 140, F: 140, H: 140 }, pos = TASKS.map((t, i) => [20 + depth[i] * 128, Y[t[0]]]);
    let s = "";
    TASKS.forEach((t, i) => t[3].forEach((p) => {
      const crit = cp.slack[p] === 0 && cp.slack[i] === 0 && cp.EF[p] === cp.ES[i];
      s += arrow([pos[p][0] + W, pos[p][1]], [pos[i][0] - 2, pos[i][1]], crit ? 'class="s-acc" stroke-width="3"' : 'class="s-line" stroke-width="1.6"', crit ? 'class="f-acc"' : 'style="fill:var(--text-dim)"');
    }));
    s += TASKS.map((t, i) => { const [x, y] = pos[i], c = cp.slack[i] === 0; return `<rect x="${x}" y="${y - H / 2}" width="${W}" height="${H}" rx="8" class="${c ? "f-acc-soft s-acc" : "f-elev s-line"}"/><text x="${x + W / 2}" y="${y - 9}" text-anchor="middle" class="t" style="font-size:12.5px;font-weight:700">${t[0]} ${t[1]} ${t[2]}일</text><text x="${x + 6}" y="${y + 9}" class="t-mono" style="font-size:10.5px">ES ${cp.ES[i]} EF ${cp.EF[i]}</text><text x="${x + 6}" y="${y + 23}" class="t-mono" style="font-size:10.5px">LS ${cp.LS[i]} 여유 ${cp.slack[i]}</text>`; }).join("");
    return { s, cp };
  }
  // 그림 13-3: 강한 연결 요소와 축약 그래프
  function fig3() {
    const P = [[60, 60], [170, 60], [115, 150], [270, 60], [380, 60], [325, 150], [430, 215], [540, 215], [485, 130]];
    const sc = AL.scc(SG), groups = AL.range(sc.count, (c) => AL.range(SG.n).filter((v) => sc.comp[v] === c));
    let s = groups.map((vs) => { const xs = vs.map((v) => P[v][0]), ys = vs.map((v) => P[v][1]); return `<rect x="${Math.min(...xs) - 30}" y="${Math.min(...ys) - 30}" width="${Math.max(...xs) - Math.min(...xs) + 60}" height="${Math.max(...ys) - Math.min(...ys) + 60}" rx="26" class="f-acc2-soft"/>`; }).join("");
    s += SG.edges.map(([u, v]) => { const [a, b] = clipC(P[u], P[v], 16); const inner = sc.comp[u] === sc.comp[v]; return arrow(a, b, inner ? 'class="s-line" stroke-width="2"' : 'class="s-acc" stroke-width="2.5"', inner ? 'style="fill:var(--text-dim)"' : 'class="f-acc"'); }).join("");
    s += P.map((p, v) => `<circle cx="${p[0]}" cy="${p[1]}" r="16" class="f-surface s-line"/><text x="${p[0]}" y="${p[1] + 5}" text-anchor="middle" class="t" style="font-weight:700">${L(v)}</text>`).join("");
    const name = (vs) => vs.map(L).join(""), CP = {}, cpos = [[630, 70], [750, 70], [690, 200]], order = [0, 3, 6].map((v) => sc.comp[v]);
    order.forEach((c, i) => { CP[c] = cpos[i]; });
    const cedges = new Set(); SG.edges.forEach(([u, v]) => { if (sc.comp[u] !== sc.comp[v]) cedges.add(sc.comp[u] + "," + sc.comp[v]); });
    s += `<text x="600" y="24" class="t" style="font-weight:700">축약 그래프</text>`;
    s += [...cedges].map((k) => { const [a, b] = k.split(",").map(Number), [p, q] = clipC(CP[a], CP[b], 28); return arrow(p, q, 'class="s-acc" stroke-width="2.5"', 'class="f-acc"'); }).join("");
    s += order.map((c) => `<circle cx="${CP[c][0]}" cy="${CP[c][1]}" r="28" class="f-acc2-soft s-line"/><text x="${CP[c][0]}" y="${CP[c][1] + 5}" text-anchor="middle" class="t" style="font-weight:700">${name(groups[c])}</text>`).join("");
    return { s, sc, groups, cedges };
  }
  return { fig1, fig2, fig3 };
})();
function critical(tasks) { // 독립 구현: 모든 경로를 열거해 가장 긴 경로 길이로 ES, 뒤에서 LS를 구한다
  const n = tasks.length, succ = AL.range(n, () => []);
  tasks.forEach((t, i) => t[3].forEach((p) => succ[p].push(i)));
  const longestTo = (i) => tasks[i][3].reduce((m, p) => Math.max(m, longestTo(p) + tasks[p][2]), 0);
  const longestFrom = (i) => tasks[i][2] + succ[i].reduce((m, q) => Math.max(m, longestFrom(q)), 0);
  const ES = AL.range(n, longestTo), EF = ES.map((e, i) => e + tasks[i][2]), total = Math.max(...EF);
  const LS = AL.range(n, (i) => total - longestFrom(i)), LF = LS.map((l, i) => l + tasks[i][2]), slack = LS.map((l, i) => l - ES[i]);
  return { ES, EF, LS, LF, slack, total };
}

if (process.argv[2] === "--print") {
  ["fig1", "fig2", "fig3"].forEach((f) => console.log(`\n==== ${f}\n${FIGS[f]().s}`));
  process.exit(0);
}

const c = check("dag");
const F1 = FIGS.fig1(), F2 = FIGS.fig2(), F3 = FIGS.fig3();
[F1, F2, F3].forEach((f, i) => c.ok(c.html.includes(f.s), `그림 13-${i + 1} SVG가 계산과 같다`));
c.has("그림 13-3.", "그림 번호");

/* 장 안의 함수 */
const kahnTrace = c.fn("kahnTrace"), topoWays = c.fn("topoWays"), judgeTopo = c.fn("judgeTopo", ["topoWays"]), dfsTopoTrace = c.fn("dfsTopoTrace");
const criticalPath = c.fn("criticalPath"), kosarajuTrace = c.fn("kosarajuTrace"), condense = c.fn("condense"), rebuildSet = c.fn("rebuildSet"), randomDag = c.fn("randomDag");
const isTopo = (g, ord) => { const pos = []; ord.forEach((v, i) => { pos[v] = i; }); return ord.length === g.n && new Set(ord).size === g.n && g.edges.every(([u, v]) => pos[u] < pos[v]); };
const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).map((p) => [x].concat(p))));
const randDir = (seed, n, p) => { const r = AL.rng(seed), edges = []; for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) if (u !== v && r() < p) edges.push([u, v]); return { n, edges, directed: true }; };

for (let seed = 1; seed <= 60; seed++) {
  const g = seed % 3 ? randomDag(5 + (seed % 4), seed) : randDir(seed, 4 + (seed % 4), 0.25), K = kahnTrace(g), ref = AL.topo(g);
  c.eq(K.order, ref.order, "kahnTrace 순서 = AL.topo"); c.eq(K.ok, ref.ok, "kahnTrace 사이클 판정");
  const D = dfsTopoTrace(g);
  c.eq(D.ok, ref.ok, "세 가지 색 사이클 판정");
  if (D.ok) c.ok(isTopo(g, D.order), "DFS 끝난 순서의 역순은 위상 순서");
  else { const cy = D.cycle; c.ok(cy.length >= 2 && cy.every((v, i) => g.edges.some(([a, b]) => a === v && b === cy[(i + 1) % cy.length])), "찾은 사이클이 실제 사이클"); }
  if (g.n <= 7) {
    const all = perms(AL.range(g.n)).filter((p) => isTopo(g, p)).length;
    c.eq(topoWays(g)[0], all, "위상 순서의 수 = 전수 조사");
  }
  const kc = kosarajuTrace(g), sc = AL.scc(g);
  c.ok(kc.count === sc.count && AL.range(g.n).every((u) => AL.range(g.n).every((v) => (kc.comp[u] === kc.comp[v]) === (sc.comp[u] === sc.comp[v]))), "코사라주 = 타잔(AL.scc)");
  c.ok(AL.topo(condense(g, kc.comp, kc.count)).ok, "축약 그래프는 DAG");
  const s = seed % g.n, rb = rebuildSet(g, [s]), bf = AL.bfs(g, s);
  c.eq([...rb].sort((a, b) => a - b), AL.range(g.n).filter((v) => v !== s && bf.dist[v] !== Infinity), "다시 빌드할 대상 = 도달 가능한 정점");
}
// judgeTopo: 진입 차수 0인(선행이 모두 끝난) 정점만 받아들이고, 남은 순서 수가 맞는다
for (let seed = 1; seed <= 30; seed++) {
  const g = randomDag(6, seed), f = topoWays(g), chosen = [];
  while (chosen.length < g.n) {
    const res = AL.range(g.n).map((v) => [v, judgeTopo(g, chosen, v)]), good = res.filter(([, j]) => j.ok).map(([v]) => v);
    const avail = AL.range(g.n).filter((v) => !chosen.includes(v) && g.edges.every(([a, b]) => b !== v || chosen.includes(a)));
    c.eq(good, avail, "judgeTopo 가능한 정점"); c.ok(res.every(([, j]) => j.ok || j.why.length > 8), "judgeTopo 이유");
    const mask = chosen.reduce((m, v) => m | (1 << v), 0);
    c.eq(good.reduce((s, v) => s + f[mask | (1 << v)], 0), f[mask], "남은 순서 수의 합");
    chosen.push(good[seed % good.length]);
  }
  c.ok(isTopo(g, chosen), "고른 순서는 위상 순서");
}
// 임계 경로: 장의 함수 = 모든 경로 열거
for (let seed = 1; seed <= 40; seed++) {
  const r = AL.rng(seed), n = 4 + r.int(6), tasks = AL.range(n, (i) => [L(i), "", 1 + r.int(9), AL.range(i).filter(() => r() < 0.3)]);
  const a = criticalPath(tasks.map((t) => ({ d: t[2], deps: t[3] }))), b = critical(tasks);
  c.eq([a.ES, a.EF, a.LS, a.LF, a.slack, a.total], [b.ES, b.EF, b.LS, b.LF, b.slack, b.total], "criticalPath");
}

/* 본문 숫자 */
const K = kahnTrace(CG), names = K.order.map((v) => COURSE[v]).join(", ");
c.has(`${names}`, "칸 알고리즘 순서"); c.eq(K.order, [0, 1, 2, 3, 4, 5, 6, 7], "과목 번호가 이미 위상 순서");
const ways = topoWays(CG)[0];
c.has(`${ways}가지`, "선수 과목 위상 순서의 수"); c.ok(ways === perms(AL.range(8)).filter((p) => isTopo(CG, p)).length, "과목 순서의 수 전수 확인");
c.has("처음에 진입 차수가 0인 과목은 프로그래밍 기초와 이산수학", "진입 차수 0");
c.eq(AL.topo(CG).indeg.map((d, v) => (d === 0 ? v : -1)).filter((v) => v >= 0), [0, 1], "진입 차수 0인 과목");
{ // 사이클을 더하면: 컴파일러 → 자료구조
  const g2 = { n: 8, edges: CG.edges.concat([[7, 2]]), directed: true }, k2 = kahnTrace(g2);
  c.ok(!k2.ok && k2.order.length === 3, "사이클 추가 시 3개만 출력"); c.has("세 과목만 내보내고 멈춘다", "사이클 본문");
  c.eq(k2.order, [0, 1, 3], "출력된 세 과목"); const d2 = dfsTopoTrace(g2); c.eq(d2.cycle.map((v) => COURSE[v]).join(" → "), "자료구조 → 알고리즘 → 컴파일러", "세 가지 색이 찾은 사이클"); c.has("자료구조 → 알고리즘 → 컴파일러 → 자료구조", "사이클 본문 2");
}
{ const D = dfsTopoTrace(CG); c.has(D.order.map((v) => COURSE[v]).join(", "), "DFS 위상 순서"); c.ok(D.order.join() !== K.order.join(), "두 방법의 순서가 다르다"); }
// 임계 경로
const cp = F2.cp, T = TASKS;
c.eq(cp.total, 20, "프로젝트 20일"); c.has("가장 빨리 끝나는 날은 20일째", "20일");
c.has(`임계 경로는 ${AL.range(T.length).filter((i) => cp.slack[i] === 0).map((i) => T[i][0]).join("–")}`, "임계 경로");
c.has(`C의 여유는 ${cp.slack[2]}일`, "C 여유"); c.has(`G의 여유는 ${cp.slack[6]}일`, "G 여유");
{ const t2 = TASKS.map((t) => t.slice()); t2[2][2] += 4; const c2 = critical(t2); c.eq(c2.total, 21, "C를 4일 늦추면 21일"); c.has("21일", "C 4일 지연"); }
{ const t3 = TASKS.map((t) => t.slice()); t3[3][2] -= 4; const c3 = critical(t3); c.eq(c3.total, 17, "D를 4일 줄이면 17일"); c.has("17일로 3일만", "D 단축"); }
// SCC
const sc = F3.sc;
c.eq(sc.count, 3, "SCC 3개"); c.has("강한 연결 요소는 {A, B, C}, {D, E, F}, {G, H, I} 세 개", "SCC 본문");
c.eq(F3.cedges.size, 3, "축약 그래프 간선 3개");
{ const kc = kosarajuTrace(SG); c.has(`끝난 순서는 ${kc.finish.map(L).join(", ")}`, "코사라주 끝난 순서"); }
// 다시 빌드
const rb = (f) => [...rebuildSet(BG, [BUILD.indexOf(f)])].sort((a, b) => a - b).map((v) => BUILD[v]);
c.eq(rb("util.h"), ["parse.o", "eval.o", "app", "tests"], "util.h"); c.has("parse.o, eval.o, app, tests 4개", "util.h 본문");
c.eq(rb("parse.h").length, 5, "parse.h 5개"); c.has("parse.h를 고치면 5개", "parse.h 본문");
c.eq(rb("main.c"), ["main.o", "app"], "main.c"); c.has("main.c만 고치면 main.o와 app 2개", "main.c 본문");
// 퀴즈
{ const q = { n: 5, edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]], directed: true }; c.eq(topoWays(q)[0], 2, "퀴즈: 순서 2가지"); }
{ const q = { n: 6, edges: [[0, 2], [1, 2], [2, 3], [2, 4], [4, 5]], directed: true }; c.eq(AL.topo(q).order, [0, 1, 2, 3, 4, 5], "퀴즈 칸 순서"); }
c.done();
