/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 16장 네트워크 흐름: 본문 숫자, 그림, 장 안의 계산 함수를 다시 계산해 확인한다.
   node algo/scripts/check-flow.cjs           검사
   node algo/scripts/check-flow.cjs --inject  그림 SVG를 다시 만들어 장에 써 넣는다(원고를 고칠 때만) */
const fs = require("node:fs");
const path = require("node:path");
const { AL, check } = require("./lib/chapter.cjs");

const BOOK = { n: 6, xy: [[0.04, 0.5], [0.96, 0.5], [0.33, 0.1], [0.33, 0.9], [0.67, 0.1], [0.67, 0.9]], edges: [[0, 2, 12], [0, 3, 10], [2, 3, 4], [2, 4, 6], [2, 5, 5], [3, 5, 9], [5, 4, 3], [4, 1, 10], [5, 1, 12]] };
const DIAMOND = (C) => ({ n: 4, xy: [[0.05, 0.5], [0.95, 0.5], [0.5, 0.08], [0.5, 0.92]], edges: [[0, 2, C], [0, 3, C], [2, 3, 1], [2, 1, C], [3, 1, C]] });
const NM = (v) => (v === 0 ? "s" : v === 1 ? "t" : String.fromCharCode(95 + v));
const BOOKP = [[0, 0], [0, 1], [1, 0], [2, 1], [2, 4], [3, 2], [3, 3], [4, 2]];
const r1 = (v) => +v.toFixed(1);

/* ---------- 그림 생성기 ---------- */
const DEFS = (id) => `<defs><marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="f-acc2-soft s-line"/></marker></defs>`;
function svgNet(g, o) {
  const X = (x) => r1(o.x0 + x * o.w), Y = (y) => r1(o.y0 + y * o.h), rr = o.r || 18, names = o.names || NM;
  let s = "", labels = "";
  const has = new Set(g.edges.map((e) => e[0] + ">" + e[1]));
  g.edges.forEach(([u, v], id) => {
    const st = o.edge(id); if (st == null) return;
    const x1 = X(g.xy[u][0]), y1 = Y(g.xy[u][1]), x2 = X(g.xy[v][0]), y2 = Y(g.xy[v][1]), L = Math.hypot(x2 - x1, y2 - y1);
    const bend = has.has(v + ">" + u) || (o.bend && o.bend(id)) ? 22 : 0, nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
    const cx = (x1 + x2) / 2 + nx * bend, cy = (y1 + y2) / 2 + ny * bend;
    const a0 = Math.atan2(cy - y1, cx - x1), a1 = Math.atan2(y2 - cy, x2 - cx);
    const sx = r1(x1 + Math.cos(a0) * rr), sy = r1(y1 + Math.sin(a0) * rr), ex = r1(x2 - Math.cos(a1) * (rr + 2)), ey = r1(y2 - Math.sin(a1) * (rr + 2));
    s += bend ? `<path d="M${sx} ${sy}Q${r1(cx)} ${r1(cy)} ${ex} ${ey}" fill="none" ${st} marker-end="url(#${o.marker})"/>` : `<path d="M${sx} ${sy}L${ex} ${ey}" ${st} marker-end="url(#${o.marker})"/>`;
    const lab = o.label(id); if (lab == null) return;
    const mx = r1(0.25 * sx + 0.5 * cx + 0.25 * ex), my = r1(0.25 * sy + 0.5 * cy + 0.25 * ey), fw = Math.max(26, String(lab).length * 8 + 10);
    labels += `<rect x="${r1(mx - fw / 2)}" y="${r1(my - 10)}" width="${fw}" height="20" rx="5" class="f-elev s-line"/><text x="${mx}" y="${r1(my + 4.5)}" text-anchor="middle" class="t-mono">${lab}</text>`;
  });
  let nodes = "";
  for (let v = 0; v < g.n; v++) nodes += `<circle cx="${X(g.xy[v][0])}" cy="${Y(g.xy[v][1])}" r="${rr}" ${o.node(v)}/><text x="${X(g.xy[v][0])}" y="${r1(Y(g.xy[v][1]) + 5)}" text-anchor="middle" class="t" style="font-weight:700">${names(v)}</text>`;
  return s + labels + nodes;
}
const plainNode = () => 'class="f-surface s-line"';
function fig1() {
  const mf = AL.maxflow(6, BOOK.edges, 0, 1);
  return `<svg viewBox="0 0 800 320" role="img" aria-label="소스 s에서 싱크 t까지 정점 여섯 개의 흐름 네트워크와 간선마다 흐름/용량을 적은 최대 흐름">` + DEFS("m16a") +
    svgNet(BOOK, { x0: 50, y0: 30, w: 700, h: 260, marker: "m16a", edge: (i) => (mf.flowOn[i] > 0 ? `class="s-acc" style="stroke-width:${r1(1.5 + 3 * mf.flowOn[i] / BOOK.edges[i][2])}"` : 'class="s-line" stroke-dasharray="5 4"'), label: (i) => `${mf.flowOn[i]}/${BOOK.edges[i][2]}`, node: plainNode }) + `</svg>`;
}
function fig2() {
  const g = DIAMOND(1);
  const panel = (ox, title, arcs, foot) => {
    const G = { n: 4, xy: g.xy, edges: arcs.map((a) => [a[0], a[1], 1]) };
    return `<text x="${ox + 120}" y="22" text-anchor="middle" class="t" style="font-weight:700">${title}</text>` +
      svgNet(G, { x0: ox, y0: 40, w: 240, h: 220, r: 16, marker: "m16b", bend: (i) => arcs[i][4], edge: (i) => arcs[i][3], label: (i) => arcs[i][2], node: plainNode }) +
      `<text x="${ox + 120}" y="300" text-anchor="middle" class="t-dim">${foot}</text>`;
  };
  const acc = 'class="s-acc" style="stroke-width:4"', line = 'class="s-line"', back = 'style="stroke:var(--c2);stroke-width:2"  stroke-dasharray="6 4"', full = 'class="s-line" stroke-dasharray="2 4"';
  // 흐름 1/1을 보낸 간선과 남은 간선을 실제 계산으로 확인: 첫 경로 s→a→b→t
  return `<svg viewBox="0 0 800 320" role="img" aria-label="용량 1인 다이아몬드 네트워크에서 탐욕이 막히는 모습, 역방향 간선이 있는 잔여 그래프, 최대 흐름 2">` + DEFS("m16b") +
    panel(10, "① s→a→b→t로 1", [[0, 2, "1/1", acc], [0, 3, "0/1", line], [2, 3, "1/1", acc], [2, 1, "0/1", line], [3, 1, "1/1", acc]], "값 1, 남은 용량으로는 막힘") +
    panel(280, "② 잔여 그래프", [[2, 0, "1", back], [0, 3, "1", acc], [3, 2, "1", acc], [2, 1, "1", acc], [1, 3, "1", back]], "역방향 b→a로 s→b→a→t") +
    panel(550, "③ 1을 더 보냄", [[0, 2, "1/1", acc], [0, 3, "1/1", acc], [2, 3, "0/1", full], [2, 1, "1/1", acc], [3, 1, "1/1", acc]], "값 2 = 최대 흐름") + `</svg>`;
}
function fig3() {
  const mf = AL.maxflow(6, BOOK.edges, 0, 1), S = new Set(mf.cut), cut = new Set(mf.cutEdges);
  return `<svg viewBox="0 0 800 320" role="img" aria-label="최대 흐름을 보낸 뒤 s에서 닿는 정점 s, a, b를 칠한 최소 컷과 그 컷을 건너는 간선 세 개">` + DEFS("m16c") +
    `<path d="M20 20H330C420 20 420 300 330 300H20Z" class="f-acc-soft"/><text x="40" y="44" class="t-dim">S = {${mf.cut.map(NM).join(", ")}}</text><text x="780" y="44" text-anchor="end" class="t-dim">T</text>` +
    svgNet(BOOK, { x0: 50, y0: 30, w: 700, h: 260, marker: "m16c", edge: (i) => (cut.has(i) ? 'class="s-acc" style="stroke-width:4"' : 'class="s-line"'), label: (i) => (cut.has(i) ? `${BOOK.edges[i][2]}` : null), node: (v) => (S.has(v) ? 'style="fill:var(--c1)"' : 'style="fill:var(--c2)"') }).replace(/class="t" style="font-weight:700">/g, 'class="t" style="font-weight:700;fill:var(--on-accent)">') +
    `<text x="400" y="314" text-anchor="middle" class="t">컷의 용량 ${mf.cutEdges.map((i) => BOOK.edges[i][2]).join(" + ")} = ${mf.cutEdges.reduce((t, i) => t + BOOK.edges[i][2], 0)} = 최대 흐름 ${mf.flow}</text></svg>`;
}
function fig4() {
  const L = 5, ed = AL.range(L, (i) => [0, 2 + i, 1]).concat(BOOKP.map(([k, o]) => [2 + k, 7 + o, 1]), AL.range(5, (j) => [7 + j, 1, 1]));
  const mf = AL.maxflow(12, ed, 0, 1), xy = [[0.03, 0.5], [0.97, 0.5]].concat(AL.range(5, (i) => [0.3, 0.06 + i * 0.22]), AL.range(5, (j) => [0.7, 0.06 + j * 0.22]));
  const names = (v) => (v < 2 ? "st"[v] : v < 7 ? "K" + (v - 1) : "O" + (v - 6));
  return `<svg viewBox="0 0 800 320" role="img" aria-label="배달 기사 다섯 명과 주문 다섯 건의 이분 그래프에 소스와 싱크를 더한 흐름 네트워크와 최대 매칭">` + DEFS("m16d") +
    `<text x="226" y="16" text-anchor="middle" class="t-dim">기사</text><text x="574" y="16" text-anchor="middle" class="t-dim">주문</text>` +
    svgNet({ n: 12, xy, edges: ed }, { x0: 40, y0: 34, w: 720, h: 260, r: 15, names, marker: "m16d", edge: (i) => (i >= L && i < L + BOOKP.length ? (mf.flowOn[i] ? 'class="s-acc" style="stroke-width:4"' : 'class="s-line" stroke-dasharray="4 4"') : 'class="s-line"'), label: (i) => (i === 0 || i === L + BOOKP.length ? "1" : null), node: plainNode }) +
    `<text x="400" y="314" text-anchor="middle" class="t-dim">모든 용량 1 · 최대 흐름 ${mf.flow} = 최대 매칭 ${mf.flow}쌍</text></svg>`;
}
const FIGS = [fig1, fig2, fig3, fig4];

if (process.argv.includes("--inject")) {
  const file = path.join(__dirname, "../chapters/flow.html");
  let html = fs.readFileSync(file, "utf8");
  FIGS.forEach((f, i) => {
    const re = new RegExp(`(<figure class="diagram">\\s*)(?:<!--FIG${i + 1}-->|<svg(?:(?!<figcaption)[\\s\\S])*?</svg>)(\\s*<figcaption><b>그림 16-${i + 1}\\.)`);
    if (!re.test(html)) throw new Error("figure " + (i + 1) + " not found");
    html = html.replace(re, (m, a, b) => a + f() + b);
  });
  fs.writeFileSync(file, html);
  console.log("figures injected");
  process.exit(0);
}

const c = check("flow");
c.eq((c.html.match(/<figure class="diagram">/g) || []).length, 4, "그림 4개");
FIGS.forEach((f, i) => c.ok(c.html.includes(f()), `그림 16-${i + 1}이 생성기와 같다`));

/* ---------- 본문 숫자 ---------- */
const ffTrace = c.fn("ffTrace", ["buildRes"]);
const mf = AL.maxflow(6, BOOK.edges, 0, 1);
c.eq(mf.flow, 20, "그림 16-1 최대 흐름 20");
c.eq(mf.flowOn, [11, 9, 0, 6, 5, 9, 2, 8, 12], "간선별 흐름");
c.has("s에서 11 + 9 = 20이 나가고 t로 8 + 12 = 20이 들어온다", "그림 16-1 설명");
c.has("a에서 5, b에서 9가 들어오고 c로 2, t로 12가 나간다", "보존 예");
{ // 흐름 보존·용량 제한
  const bal = new Array(6).fill(0); BOOK.edges.forEach(([u, v, cp], i) => { c.ok(mf.flowOn[i] >= 0 && mf.flowOn[i] <= cp, "용량 제한"); bal[u] -= mf.flowOn[i]; bal[v] += mf.flowOn[i]; });
  c.eq(bal.slice(2), [0, 0, 0, 0], "보존"); c.eq(bal[1], 20, "t로 20");
}
const ek = ffTrace(6, BOOK.edges, 0, 1, "bfs");
c.eq(ek.steps.map((s) => s.path.map(NM).join("→") + ":" + s.push), ["s→a→c→t:6", "s→a→d→t:5", "s→b→d→t:7", "s→b→d→c→t:2"], "BFS 증가 경로");
c.has("s→a→c→t로 6, s→a→d→t로 5, s→b→d→t로 7, s→b→d→c→t로 2를 보내 값 20", "본문 증가");
c.eq(mf.cut.map(NM), ["s", "a", "b"], "최소 컷 s쪽"); c.eq(mf.cutEdges, [3, 4, 5], "최소 컷 간선");
c.has("건너는 간선 a→c(6), a→d(5), b→d(9)의 합 20", "최소 컷"); c.has("6 + 5 + 9 = 20", "그림 16-3");
{ // 모든 s-t 컷을 전수로: 최소 = 20, 최소 컷은 하나({s,a,b})
  const cutCap = c.fn("cutCap"); let best = Infinity, arg = [];
  for (let m = 0; m < 16; m++) { const side = [1, 0, m & 1, (m >> 1) & 1, (m >> 2) & 1, (m >> 3) & 1], cp = cutCap(BOOK.edges, side); if (cp < best) { best = cp; arg = [side]; } else if (cp === best) arg.push(side); }
  c.eq(best, 20, "전수 최소 컷 20"); c.eq(arg.length, 1, "최소 컷 하나");
  // a→b를 10으로: 그대로 20
  const g2 = BOOK.edges.map((e, i) => (i === 2 ? [e[0], e[1], 10] : e)); c.eq(AL.maxflow(6, g2, 0, 1).flow, 20, "a→b를 10으로 올려도 20");
  // a→c를 12로 올리면 최소 컷이 옮겨 간다
  const g3 = BOOK.edges.map((e, i) => (i === 3 ? [e[0], e[1], 12] : e)), m3 = AL.maxflow(6, g3, 0, 1);
  c.eq([m3.flow, m3.cutEdges], [21, [0, 5]], "a→c를 12로: 21, 컷 s→a·b→d"); c.has("최대 흐름은 21로 1만 늘고, 최소 컷은 s→a(12)와 b→d(9)로", "본문");
}
{ // 다이아몬드: 나쁜 선택 2C, BFS 2
  for (const C of [1, 5, 100, 1000]) { const g = DIAMOND(C), w = ffTrace(4, g.edges, 0, 1, "worst"), b = ffTrace(4, g.edges, 0, 1, "bfs"); c.eq([w.steps.length, b.steps.length, w.flow, b.flow], [2 * C, 2, 2 * C, 2 * C], `다이아몬드 C=${C}`); }
  c.has("C가 1,000이면 심술궂은 선택은 2,000번, BFS는 2번이다", "본문"); c.has("200번", "예측");
  // 되돌리기 없는 탐욕: s→a→b→t 뒤 남은 용량만으로 경로 없음
  const g = DIAMOND(1), f = [1, 0, 1, 0, 1], rem = g.edges.map((e, i) => e[2] - f[i]);
  const reach = new Set([0]); let grew = true; while (grew) { grew = false; g.edges.forEach(([u, v], i) => { if (rem[i] > 0 && reach.has(u) && !reach.has(v)) { reach.add(v); grew = true; } }); }
  c.ok(!reach.has(1), "탐욕은 1에서 막힌다"); c.eq(AL.maxflow(4, g.edges, 0, 1).flow, 2, "최대 2");
}
{ // 이분 매칭
  const matchTrace = c.fn("matchTrace", ["ffTrace", "buildRes"]), r = matchTrace(5, 5, BOOKP);
  c.eq(r.size, 5, "매칭 5쌍"); c.eq(r.flips, 2, "짝을 바꾼 증가 2번");
  const P = r.steps.map((s) => s.path.map(([a, i]) => a + (i + 1)).join("–"));
  c.eq(P, ["K1–O1", "K3–O2", "K4–O3", "K5–O3–K4–O4", "K2–O1–K1–O2–K3–O5"], "증가 경로");
  c.has("K2–O1–K1–O2–K3–O5로", "본문"); c.has("최대 매칭(5쌍)", "그림 16-4");
  // 전수: 크기 5짜리 매칭이 존재하고 어떤 매칭도 5를 넘지 않는다(간선 부분집합 전수)
  let best = 0; for (let m = 0; m < 1 << BOOKP.length; m++) { const ks = new Set(), os = new Set(); let ok = true, n = 0; BOOKP.forEach(([k, o], i) => { if ((m >> i) & 1) { if (ks.has(k) || os.has(o)) ok = false; ks.add(k); os.add(o); n++; } }); if (ok) best = Math.max(best, n); }
  c.eq(best, 5, "전수 최대 매칭");
  for (let seed = 1; seed <= 40; seed++) { // 무작위 이분 그래프: matchTrace 크기 = 전수 최대 매칭
    const rr = AL.rng(seed), pr = []; for (let k = 0; k < 4; k++) for (let o = 0; o < 4; o++) if (rr() < 0.4) pr.push([k, o]);
    let bb = 0; for (let m = 0; m < 1 << pr.length; m++) { const ks = new Set(), os = new Set(); let ok = true, n = 0; pr.forEach(([k, o], i) => { if ((m >> i) & 1) { if (ks.has(k) || os.has(o)) ok = false; ks.add(k); os.add(o); n++; } }); if (ok) bb = Math.max(bb, n); }
    c.eq(matchTrace(4, 4, pr).size, bb, "무작위 매칭 크기");
  }
}
c.eq(100 * 1000, 1e5, "VE"); c.has("VE = 10⁵번", "퀴즈"); c.has("VE² = 10⁸번", "퀴즈");

/* ---------- 장 안의 계산 함수 검증 ---------- */
{
  const randNet = c.fn("randNet"), resCap = c.fn("resCap", ["resArcs"]), pushPath = c.fn("pushPath"), findPath = c.fn("findPath", ["resArcs"]);
  const judge = c.fn("judgeStep", ["resArcs", "resCap", "findPath"]), cutCap = c.fn("cutCap");
  for (let seed = 1; seed <= 60; seed++) {
    const g = randNet(5 + (seed % 9), seed, [5, 20, 1000][seed % 3]);
    c.ok(g.edges.every(([u, v]) => v !== 0 && u !== 1 && u !== v), "s로 들어가거나 t에서 나가는 간선 없음");
    const a = AL.maxflow(g.n, g.edges, 0, 1), b = AL.maxflow(g.n, g.edges, 0, 1, { method: "dfs" });
    const tb = ffTrace(g.n, g.edges, 0, 1, "bfs"), td = ffTrace(g.n, g.edges, 0, 1, "dfs");
    c.eq(tb.steps.map((s) => s.push), a.paths.map((p) => p.push), "ffTrace(bfs) = AL.maxflow");
    c.eq(td.steps.map((s) => s.push), b.paths.map((p) => p.push), "ffTrace(dfs) = AL.maxflow(dfs)");
    c.eq(cutCap(g.edges, tb.side), tb.flow, "최대 흐름 = 찾은 컷의 용량");
    if (g.n <= 9) { const tw = ffTrace(g.n, g.edges, 0, 1, "worst"); c.eq(tw.flow, tb.flow, "심술궂은 선택도 같은 값"); c.ok(tw.steps.length >= 1 || tb.flow === 0, "증가"); }
    if (g.n <= 10) { // 전수 최소 컷
      let best = Infinity; for (let m = 0; m < 1 << (g.n - 2); m++) best = Math.min(best, cutCap(g.edges, [1, 0].concat(AL.range(g.n - 2, (i) => (m >> i) & 1))));
      c.eq(best, tb.flow, "전수 최소 컷 = 최대 흐름");
    }
    // 직접 해보기: 판정이 맞다고 한 점만 따라가며 경로를 만들고 보내기를 반복하면 최대 흐름에 닿는다
    let f = g.edges.map(() => 0), aug = 0;
    for (let guard = 0; guard < 400; guard++) {
      const p = findPath(g.n, g.edges, f, 0, 1, null); if (!p) break;
      const pth = [0]; for (let k = 1; k < p.length; k++) { c.ok(judge(g.n, g.edges, f, pth, p[k], 1).ok, "BFS 경로의 다음 점은 맞다"); pth.push(p[k]); }
      const bn = Math.min(...p.slice(1).map((x, k) => resCap(g.edges, f, p[k], x)));
      f = pushPath(g.edges, f, p, bn); aug++;
      c.ok(f.every((x, i) => x >= 0 && x <= g.edges[i][2]), "용량 제한");
    }
    const val = AL.sum(g.edges.map((e, i) => (e[0] === 0 ? f[i] : 0)));
    c.eq(val, a.flow, "직접 해보기 흐름이 최대 흐름에 닿는다");
    const bal = new Array(g.n).fill(0); g.edges.forEach(([u, v], i) => { bal[u] -= f[i]; bal[v] += f[i]; });
    c.ok(bal.every((x, v) => v < 2 || x === 0), "보존");
    // 틀린 선택: 이미 경로에 있는 점, 잔여 용량 0인 방향
    c.ok(!judge(g.n, g.edges, f, [0], 0, 1).ok, "같은 점");
  }
}
c.done();
