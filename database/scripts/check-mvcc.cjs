/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 17장 MVCC와 스냅숏 격리: 본문 숫자, 그림 17-1·17-2, 장 안의 MVCC 실행기(가시성·첫 커밋 승리·SSI·VACUUM 모형)를
   독립적인 방법(시각표로 다시 계산한 기대값, 다중 버전 직렬화 그래프, 닫힌 식)으로 확인한다.
   node database/scripts/check-mvcc.cjs --print   그림 SVG 안쪽을 출력한다 */
const { DB, check } = require("./lib/chapter.cjs");

const c = check("mvcc");
const fn = (n, d) => c.fn(n, d);
const parseOps = fn("parseOps"), mvSnapshot = fn("mvSnapshot"), isVisible = fn("isVisible");
const mvccRun = fn("mvccRun", ["mvSnapshot", "isVisible"]);
const seeProblem = fn("seeProblem", ["mvccRun", "mvSnapshot", "isVisible"]), judgeSee = fn("judgeSee", ["isVisible"]);
const vacuumSim = fn("vacuumSim"), randomSched = fn("randomSched"), mvSerializable = fn("mvSerializable");
const ssiStats = fn("ssiStats", ["randomSched", "mvSerializable", "mvccRun", "mvSnapshot", "isVisible"]);
const run = (s, o) => { const p = parseOps(s); if (!p.ok) throw new Error(p.error); return mvccRun(p.ops, o); };
const readsOf = (r, t) => r.trace.filter((e) => e.kind === "read" && e.op.t === t).map((e) => e.val);

/* ---------- 그림 ---------- */
const FIGS = (function () {
  const arrowH = (x1, y, x2) => `<line x1="${x1}" y1="${y}" x2="${x2 - 9}" y2="${y}" class="s-line" stroke-width="1.6"/><polygon points="${x2},${y} ${x2 - 9},${y - 4.5} ${x2 - 9},${y + 4.5}" style="fill:var(--text-dim)"/>`;
  const shortWhy = (v, d, snap, me, status) => {
    const st = (x) => (x >= snap.xmax ? "스냅숏 뒤 시작" : snap.xip.includes(x) ? "스냅숏 때 진행 중" : status[x] === "aborted" ? "철회됨" : "스냅숏 전 커밋");
    if (d.rule === 1) return `xmin ${v.xmin}: ${st(v.xmin)}`;
    if (d.rule === 2) return v.xmax == null ? `xmin ${v.xmin}: ${st(v.xmin)}, xmax 없음` : `xmax ${v.xmax}: 철회됨`;
    if (d.rule === 3) return v.xmax === me ? "내가 고친 버전" : `xmax ${v.xmax}: ${st(v.xmax)}`;
    return `xmax ${v.xmax}: ${st(v.xmax)}`;
  };
  // 그림 17-1: 버전 사슬과 T3의 판정
  function fig1() {
    const r = run("W1(x=9) C1 W2(x=8) R3(x)", { iso: "si", init: { x: 10 } }), ev = r.trace[r.trace.length - 1];
    const chain = ev.ver.x, snap = ev.snap, me = ev.tx[3].xid, names = r.names, st = ev.status;
    const nm = (x) => (x === 100 ? "적재" : "T" + names[x]);
    let s = `<text x="30" y="26" class="t" style="font-weight:700">T3(xid ${me})의 스냅숏: xmin ${snap.xmin} · xmax ${snap.xmax} · 진행 중 [${snap.xip.join(", ")}]</text>`;
    chain.forEach((v, i) => {
      const x = 30 + i * 250, d = ev.verdicts[i], stroke = v.xmin === 100 ? 'class="f-surface s-line"' : `class="${d.vis ? "f-ok-soft" : "f-surface"}" style="stroke:var(--c${names[v.xmin]})" stroke-width="2.5"`;
      s += `<rect x="${x}" y="48" width="190" height="104" rx="8" ${v.xmin === 100 && d.vis ? 'class="f-ok-soft s-line"' : stroke}/>`;
      s += `<text x="${x + 95}" y="80" text-anchor="middle" class="t" style="font-size:20px;font-weight:700">값 ${v.val}</text>`;
      s += `<text x="${x + 95}" y="108" text-anchor="middle" class="t-mono" style="font-size:13px">xmin ${v.xmin}(${nm(v.xmin)})</text>`;
      s += `<text x="${x + 95}" y="132" text-anchor="middle" class="t-mono" style="font-size:13px">xmax ${v.xmax == null ? "—" : v.xmax + "(" + nm(v.xmax) + ")"}</text>`;
      if (i < chain.length - 1) s += arrowH(x + 196, 100, x + 244);
      s += `<text x="${x + 95}" y="182" text-anchor="middle" class="${d.vis ? "t-acc" : "t-dim"}" style="font-weight:700">${d.vis ? "보임 ✓" : "안 보임 ✗"}</text>`;
      s += `<text x="${x + 95}" y="206" text-anchor="middle" class="t-dim" style="font-size:12px">${shortWhy(v, d, snap, me, st)}</text>`;
    });
    s += `<text x="30" y="246" class="t-dim" style="font-size:12.5px">지금 상태: ${Object.keys(st).map(Number).sort().map((x) => `${x} ${x === me ? "T3(나)" : nm(x) + " " + (st[x] === "committed" ? "커밋" : st[x] === "active" ? "진행 중" : "철회")}`).join(" · ")}</text>`;
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 760 260" style="min-width:560px" role="img" aria-label="재고 행의 세 버전과 xmin·xmax, T3의 스냅숏으로 판정한 가시성">${s}</svg></div>`, r, ev };
  }
  // 그림 17-2: 당직 의사의 쓰기 치우침
  function fig2() {
    const r = run("R1(a) R1(b) R2(a) R2(b) W1(a=0) W2(b=0) C1 C2", { iso: "si", init: { a: 1, b: 1 }, track: true });
    const evs = r.trace, lane = (t) => (t === 1 ? 70 : 170), X = (i) => 92 + i * 80;
    let s = `<text x="20" y="75" class="t" style="font-weight:700">T1</text><text x="20" y="175" class="t" style="font-weight:700">T2</text>`;
    s += `<line x1="60" y1="70" x2="740" y2="70" class="s-axis" stroke-dasharray="2 4"/><line x1="60" y1="170" x2="740" y2="170" class="s-axis" stroke-dasharray="2 4"/>`;
    const box = {};
    evs.forEach((e, i) => {
      const t = e.op.t, y = lane(t), x = X(i), lab = e.kind === "read" ? `R(${e.op.item})=${e.val}` : e.kind === "write" ? `W(${e.op.item}=${e.val})` : "커밋";
      box[i] = [x, y];
      s += `<rect x="${x - 36}" y="${y - 17}" width="72" height="34" rx="6" class="f-surface" style="stroke:var(--c${t})" stroke-width="2"/><text x="${x}" y="${y + 5}" text-anchor="middle" class="t-mono" style="font-size:12.5px">${lab}</text>`;
    });
    const rw = [];
    r.edges.forEach(([a, b, item]) => {
      const ta = r.names[a], tb = r.names[b];
      const ri = evs.findIndex((e) => e.kind === "read" && e.op.t === ta && e.op.item === item), wi = evs.findIndex((e) => e.kind === "write" && e.op.t === tb && e.op.item === item);
      const [x1, y1] = box[ri], [x2, y2] = box[wi], dir = y2 > y1 ? 1 : -1, ya = y1 + dir * 17, yb = y2 - dir * 17 - dir * 9;
      const dx = x2 - x1, dy = yb - ya, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d, hx = x2, hy = y2 - dir * 17;
      const p = (sd) => `${+(hx - ux * 9 - uy * 4.5 * sd).toFixed(1)},${+(hy - uy * 9 + ux * 4.5 * sd).toFixed(1)}`;
      s += `<line x1="${x1}" y1="${ya}" x2="${+(hx - ux * 9).toFixed(1)}" y2="${+(hy - uy * 9).toFixed(1)}" class="s-acc" stroke-width="2" stroke-dasharray="6 4"/><polygon points="${hx},${hy} ${p(1)} ${p(-1)}" class="f-acc"/>`;
      s += `<text x="${(x1 + x2) / 2 + (dir > 0 ? 14 : -14)}" y="${120 + (dir > 0 ? -4 : 12)}" text-anchor="middle" class="t-acc" style="font-size:12.5px;font-weight:700">T${ta} →rw T${tb} (${item})</text>`;
      rw.push([ta, tb, item]);
    });
    s += `<text x="740" y="224" text-anchor="end" class="t" style="font-weight:700">결과: a = ${r.final.a}, b = ${r.final.b} → 당직 ${r.final.a + r.final.b}명</text>`;
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 760 240" style="min-width:600px" role="img" aria-label="두 트랜잭션이 같은 스냅숏에서 당직 수를 읽고 서로 다른 행을 고쳐 rw 의존이 원을 이루는 시간표">${s}</svg></div>`, r, rw };
  }
  // 그림 17-3: 위험 구조(계산 없는 개념도)
  function fig3() {
    const node = (x, label, sub, cls) => `<circle cx="${x}" cy="90" r="34" class="${cls}"/><text x="${x}" y="88" text-anchor="middle" class="t" style="font-weight:700">${label}</text><text x="${x}" y="106" text-anchor="middle" class="t-dim" style="font-size:12px">${sub}</text>`;
    let s = node(120, "T in", "", "f-surface s-line") + node(380, "T pivot", "가운데", "f-bad-soft s-line") + node(640, "T out", "", "f-surface s-line");
    s += `<line x1="158" y1="90" x2="333" y2="90" class="s-acc" stroke-width="2.5" stroke-dasharray="7 4"/><polygon points="344,90 333,85 333,95" class="f-acc"/><text x="250" y="78" text-anchor="middle" class="t-acc" style="font-weight:700">rw</text>`;
    s += `<line x1="418" y1="90" x2="593" y2="90" class="s-acc" stroke-width="2.5" stroke-dasharray="7 4"/><polygon points="604,90 593,85 593,95" class="f-acc"/><text x="510" y="78" text-anchor="middle" class="t-acc" style="font-weight:700">rw</text>`;
    s += `<path d="M 640 128 C 640 210, 120 210, 120 138" fill="none" class="s-line" stroke-width="1.6" stroke-dasharray="3 4"/><polygon points="120,128 115,140 125,140" style="fill:var(--text-dim)"/><text x="380" y="214" text-anchor="middle" class="t-dim" style="font-size:12.5px">사이클을 닫는 나머지 경로(wr·ww·rw 아무것이나, 없을 수도 있다)</text>`;
    s += `<text x="380" y="30" text-anchor="middle" class="t-dim" style="font-size:12.5px">T in이 읽은 것을 T pivot이 고쳤고, T pivot이 읽은 것을 T out이 고쳤다(모두 동시에 실행)</text>`;
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 760 230" style="min-width:560px" role="img" aria-label="rw 의존 두 개가 가운데 트랜잭션에서 이어지는 위험 구조">${s}</svg></div>` };
  }
  // 그림 17-4: PostgreSQL과 InnoDB가 옛 버전을 두는 곳(개념도)
  function fig4() {
    const r = (x, y, w, h, cls, t1, t2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" class="${cls}"/><text x="${x + w / 2}" y="${y + (t2 ? 18 : 22)}" text-anchor="middle" class="t-mono" style="font-size:12px">${t1}</text>` + (t2 ? `<text x="${x + w / 2}" y="${y + 34}" text-anchor="middle" class="t-dim" style="font-size:11px">${t2}</text>` : "");
    let s = `<text x="20" y="26" class="t" style="font-weight:700">PostgreSQL: 힙 안의 버전 사슬</text><text x="420" y="26" class="t" style="font-weight:700">InnoDB: 제자리 갱신 + 언두 로그</text>`;
    s += `<rect x="20" y="44" width="360" height="150" rx="8" class="f-elev s-line"/><text x="32" y="64" class="t-dim" style="font-size:12px">힙 페이지</text>`;
    s += r(34, 80, 100, 44, "f-surface s-line", "qty 10", "xmax 101(죽음)") + r(146, 80, 100, 44, "f-surface s-line", "qty 9", "xmax 102") + r(258, 80, 110, 44, "f-acc-soft s-acc", "qty 8", "최신, xmax 없음");
    s += `<line x1="136" y1="102" x2="140" y2="102" class="s-line"/><polygon points="146,102 138,98 138,106" style="fill:var(--text-dim)"/><line x1="248" y1="102" x2="252" y2="102" class="s-line"/><polygon points="258,102 250,98 250,106" style="fill:var(--text-dim)"/>`;
    s += `<text x="200" y="150" text-anchor="middle" class="t-dim" style="font-size:12px">옛 → 새로 잇는다 · 죽은 버전은 VACUUM이 치운다</text><text x="200" y="174" text-anchor="middle" class="t-dim" style="font-size:12px">인덱스 항목은 힙의 버전 위치를 가리킨다</text>`;
    s += `<rect x="420" y="44" width="320" height="64" rx="8" class="f-elev s-line"/><text x="432" y="64" class="t-dim" style="font-size:12px">클러스터형 인덱스 리프</text>` + r(540, 56, 190, 44, "f-acc-soft s-acc", "qty 8", "trx_id 102, 롤 포인터");
    s += `<rect x="420" y="126" width="320" height="68" rx="8" class="f-elev s-line"/><text x="432" y="146" class="t-dim" style="font-size:12px">언두 로그</text>` + r(470, 150, 110, 36, "f-surface s-line", "qty 9 (trx 101)", "") + r(610, 150, 110, 36, "f-surface s-line", "qty 10 (trx 100)", "");
    s += `<line x1="635" y1="100" x2="535" y2="143" class="s-line" stroke-width="1.6"/><polygon points="527,147 536,139 539,147" style="fill:var(--text-dim)"/><line x1="580" y1="168" x2="602" y2="168" class="s-line"/><polygon points="610,168 602,164 602,172" style="fill:var(--text-dim)"/>`;
    s += `<text x="580" y="214" text-anchor="middle" class="t-dim" style="font-size:12px">새 → 옛으로 거슬러 옛 버전을 만든다 · 퍼지 스레드가 치운다</text>`;
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 760 230" style="min-width:600px" role="img" aria-label="PostgreSQL은 힙에 모든 버전을 두고 InnoDB는 최신 버전만 인덱스에 두고 옛 값은 언두 로그에 둔다">${s}</svg></div>` };
  }
  return { fig1, fig2, fig3, fig4 };
})();

if (process.argv[2] === "--print") {
  const fs = require("node:fs"), dir = process.argv[3];
  ["fig1", "fig2", "fig3", "fig4"].forEach((f, i) => { const s = FIGS[f]().s; if (dir) fs.writeFileSync(`${dir}/fig17-${i + 1}.svg`, s); else console.log(`\n==== ${f}\n${s}`); });
  process.exit(0);
}

/* ---------- 그림이 계산과 같은가 ---------- */
const F1 = FIGS.fig1(), F2 = FIGS.fig2();
["fig1", "fig2", "fig3", "fig4"].forEach((f, i) => c.ok(c.html.includes(FIGS[f]().s), `그림 17-${i + 1} SVG가 생성기와 같다`));
c.has("그림 17-4.", "그림 번호");

/* ---------- 독립 기대값: 시각표로 다시 계산한 가시성 ----------
   스냅숏 시각 s에 보이는 값 = 내가 쓴 마지막 값, 없으면 s 전에 커밋한 트랜잭션이 쓴 값 중 사건 순서로 마지막 값, 없으면 처음 값 */
function oracleReads(res, init, iso) {
  const tr = res.trace, commitAt = {}, out = [];
  tr.forEach((e, i) => { if (e.kind === "commit") commitAt[e.op.t] = i; });
  const isoOf = (t) => (typeof iso === "object" ? iso[t] || iso.def : iso);
  const firstAt = {};
  tr.forEach((e, i) => { if (e.op && ["read", "write", "wait", "nowrite"].includes(e.kind) && firstAt[e.op.t] == null) firstAt[e.op.t] = i; });
  tr.forEach((e, i) => {
    if (e.kind !== "read") return;
    const t = e.op.t, s = isoOf(t) === "rc" ? i : firstAt[t];
    const writes = tr.slice(0, i).filter((w) => w.kind === "write" && w.op.item === e.op.item);
    const mine = writes.filter((w) => w.op.t === t);
    let v = init[e.op.item] == null ? null : init[e.op.item];
    if (mine.length) v = mine[mine.length - 1].val;
    else { const ok = writes.filter((w) => commitAt[w.op.t] != null && commitAt[w.op.t] < s); if (ok.length) v = ok[ok.length - 1].val; }
    out.push([i, v, e.val]);
  });
  return out;
}
// 다중 버전 직렬화 그래프(wr·ww·rw)에 사이클이 있는가: 커밋한 트랜잭션만
function mvsgCyclic(res) {
  const ok = (x) => res.status[x] === "committed", E = new Set(), add = (a, b) => { if (a !== b && ok(a) && ok(b)) E.add(a + ">" + b); };
  Object.keys(res.ver).forEach((item) => {
    const ch = res.ver[item], com = ch.map((v, i) => [v, i]).filter(([v]) => ok(v.xmin));
    for (let k = 1; k < com.length; k++) add(com[k - 1][0].xmin, com[k][0].xmin);
    res.trace.forEach((e) => {
      if (e.kind !== "read" || e.op.item !== item || e.idx < 0) return;
      const reader = res.tx[e.op.t].xid, pos = e.idx, creator = ch[pos].xmin;
      add(creator, reader);
      const nxt = com.find(([, i]) => i > pos);
      if (nxt) add(reader, nxt[0].xmin);
    });
  });
  const adj = {}; E.forEach((s) => { const [a, b] = s.split(">").map(Number); (adj[a] = adj[a] || []).push(b); });
  const color = {}, dfs = (u) => { color[u] = 1; for (const v of adj[u] || []) { if (color[v] === 1) return true; if (!color[v] && dfs(v)) return true; } color[u] = 2; return false; };
  return Object.keys(adj).map(Number).some((u) => !color[u] && dfs(u));
}

/* ---------- parseOps ---------- */
{
  const p = parseOps("R1(x) W2(x=5) W3(y-2) W1(x+4) C1 A2");
  c.ok(p.ok, "parseOps 정상");
  c.eq(p.ops.map((o) => [o.t, o.op, o.item, o.val, o.add]), [[1, "R", "x", undefined, undefined], [2, "W", "x", 5, undefined], [3, "W", "y", undefined, -2], [1, "W", "x", undefined, 4], [1, "C", null, undefined, undefined], [2, "A", null, undefined, undefined]], "parseOps 결과");
  ["", "   ", "R1", "W1(x)", "R1(x=3)", "C1(x)", "R9(x)", "X1(x)", "C1 R1(x)", "A2 W2(x=1)", "R1(1x)"].forEach((s) => { const q = parseOps(s); c.ok(!q.ok && q.error.length > 8, `parseOps 오류: "${s}"`); });
  c.ok(parseOps(null).ok === false, "parseOps(null)");
}
/* ---------- 가시성 규칙: 손으로 푼 예 ---------- */
{
  const st = { 100: "committed", 101: "committed", 102: "active", 103: "active", 104: "committed", 105: "aborted" };
  const snap = mvSnapshot({ 100: "committed", 101: "committed", 102: "active", 103: "active" }, 104, 103);
  c.eq(snap, { xmin: 102, xmax: 104, xip: [102] }, "mvSnapshot 예");
  const V = (xmin, xmax) => isVisible({ xmin, xmax }, snap, 103, st).vis;
  c.eq([V(100, 101), V(101, 102), V(102, null), V(103, null), V(101, 103), V(104, null), V(101, 105), V(105, null), V(101, 104)], [false, true, false, true, false, false, true, false, true], "isVisible 손 예");
  c.ok(["rule"].every(() => isVisible({ xmin: 102, xmax: null }, snap, 103, st).why.includes("진행 중")), "이유 글");
  // 퀴즈 1: xmin 102, xmax 105, xip [103], 버전 xmin 104(커밋)
  c.ok(isVisible({ xmin: 104, xmax: null }, { xmin: 102, xmax: 105, xip: [103] }, 102, { 102: "active", 103: "active", 104: "committed" }).vis, "퀴즈 1: 보인다");
  c.has("xmin = 102, xmax = 105, xip = [103]", "퀴즈 1 본문");
}
/* ---------- 그림 17-1과 본문 ---------- */
{
  const ev = F1.ev;
  c.eq(ev.snap, { xmin: 102, xmax: 104, xip: [102] }, "T3 스냅숏"); c.eq(ev.val, 9, "T3은 9를 본다"); c.eq(ev.tx[3].xid, 103, "T3 = 103");
  c.eq(ev.ver.x.map((v) => [v.val, v.xmin, v.xmax]), [[10, 100, 101], [9, 101, 102], [8, 102, null]], "버전 사슬");
  c.has("T3에게 보이는 버전은 9다", "본문"); c.has("T3(xid 103)이 읽을 때 진행 중인 트랜잭션은 102였다", "본문");
  c.has("[102]", "표"); c.ok(c.text.includes("102") && c.text.includes("104"), "표 xmin·xmax");
}
/* ---------- 예측 1 · 실행기 예제 ---------- */
{
  c.eq(readsOf(run("W1(x=9) C1 W2(x=8) R3(x) C2 R3(x)", { iso: "si", init: { x: 10 } }), 3), [9, 9], "예측 1: SI 9, 9");
  c.eq(readsOf(run("W1(x=9) C1 W2(x=8) R3(x) C2 R3(x)", { iso: "rc", init: { x: 10 } }), 3), [9, 8], "예측 1: RC 9, 8");
  c.has("(9, 8)", "예측 1 해설");
  const w = (iso) => run("R1(x) R2(x) W1(x-1) W2(x-1) C1 C2 R3(x)", { iso, init: { x: 10, y: 0 } });
  c.eq([w("rc").final.x, w("rc").tx[2].status], [8, "committed"], "기다림 RC: 새 값 위에 쓴다");
  c.eq([w("si").final.x, w("si").tx[2].status], [9, "aborted"], "기다림 SI: 철회");
  c.ok(w("si").trace.some((e) => e.kind === "wait" && e.op.t === 2), "기다림이 생긴다");
  const d = run("W1(x=1) W2(y=1) W1(y=2) W2(x=2) C1 C2 R3(x) R3(y)", { iso: "rc", init: { x: 10, y: 0 } });
  c.eq([d.tx[1].status, d.tx[2].status, d.tx[2].why, d.final.x, d.final.y], ["committed", "aborted", "교착 상태", 1, 2], "교착: 요청한 T2 철회");
  const ab = run("W1(x=5) A1 R2(x)", { iso: "si", init: { x: 10 } });
  c.eq([readsOf(ab, 2)[0], ab.ver.x.length], [10, 2], "철회된 버전은 남지만 안 보인다");
}
/* ---------- 문장 단위 vs 트랜잭션 단위 ---------- */
{
  const stmt = (p, ab, iso) => {
    const t2 = [{ t: 2, op: "W", item: "a", add: -100 }, { t: 2, op: "W", item: "b", add: 100 }, { t: 2, op: "C" }], t1 = [{ t: 1, op: "R", item: ab[0] }, { t: 1, op: "R", item: ab[1] }, { t: 1, op: "C" }];
    const r = mvccRun(t1.slice(0, p).concat(t2, t1.slice(p)), { iso, init: { a: 500, b: 500 } });
    return r.tx[1].reads.a + r.tx[1].reads.b;
  };
  c.eq(stmt(1, ["a", "b"], "rc"), 1100, "RC 합 1,100"); c.eq(stmt(1, ["b", "a"], "rc"), 900, "RC 합 900");
  [0, 1, 2].forEach((p) => [["a", "b"], ["b", "a"]].forEach((ab) => c.eq(stmt(p, ab, "si"), 1000, "SI 합 1,000")));
  [0, 2].forEach((p) => [["a", "b"], ["b", "a"]].forEach((ab) => c.eq(stmt(p, ab, "rc"), 1000, "끝 쪽이면 RC도 1,000")));
  c.has("합은 1,100원으로", "본문"); c.has("1,100원이나 900원", "시뮬레이터 설명"); c.has("합은 1,000원이다", "SI 본문");
}
/* ---------- 갱신 손실 여덟 조합 ---------- */
{
  const combo = (iso, form, during, retry) => {
    const W = (t) => (form === "app" ? { t, op: "W", item: "x", calc: (rd) => rd.x - 1 } : { t, op: "W", item: "x", add: -1 });
    let ops = during ? [{ t: 1, op: "R", item: "x" }, { t: 2, op: "R", item: "x" }, W(1), W(2), { t: 1, op: "C" }, { t: 2, op: "C" }] : [{ t: 1, op: "R", item: "x" }, { t: 2, op: "R", item: "x" }, W(1), { t: 1, op: "C" }, W(2), { t: 2, op: "C" }];
    let r = mvccRun(ops, { iso, init: { x: 10 } });
    if (retry && r.tx[2].status === "aborted") { ops = ops.concat([{ t: 3, op: "R", item: "x" }, W(3), { t: 3, op: "C" }]); r = mvccRun(ops, { iso, init: { x: 10 } }); }
    const sold = Object.values(r.tx).filter((T) => T.status === "committed").length;
    return { x: r.final.x, lost: r.final.x !== 10 - sold, t2: r.tx[2].status };
  };
  const lost = [];
  ["rc", "si"].forEach((iso) => ["app", "db"].forEach((form) => [false, true].forEach((d) => { const k = combo(iso, form, d, false); if (k.lost) lost.push(`${iso}-${form}`); if (iso === "si") { c.eq(k.t2, "aborted", "SI는 T2 철회"); c.eq(combo(iso, form, d, true).x, 8, "SI 재시도 → 8"); } })));
  c.eq(lost, ["rc-app", "rc-app"], "갱신 손실은 RC + 읽은 값으로 계산 두 조합뿐");
  c.eq(combo("rc", "app", false, false).x, 9, "예측 2: 9"); c.eq(combo("rc", "db", true, false).x, 8, "RC qty − 1 = 8");
  c.has("여덟 가지 조합 중 갱신 손실(재고 9로 끝남)이 생기는 것은 ‘READ COMMITTED + 읽은 값으로 계산’ 두 가지뿐", "시뮬레이터 설명");
}
/* ---------- 쓰기 치우침과 SSI ---------- */
{
  const doctors = (n, iso, conc, retry) => {
    const items = ["a", "b", "c"].slice(0, n), when = (rd) => items.reduce((s, x) => s + (rd[x] || 0), 0) >= 2, init = {};
    items.forEach((x) => { init[x] = 1; });
    const reads = (t) => items.map((x) => ({ t, op: "R", item: x })), wr = (t) => ({ t, op: "W", item: items[(t - 1) % n], val: 0, when }), ts = items.map((x, i) => i + 1);
    let ops = conc ? ts.flatMap(reads).concat(ts.map(wr), ts.map((t) => ({ t, op: "C" }))) : ts.flatMap((t) => reads(t).concat([wr(t), { t, op: "C" }]));
    let r = mvccRun(ops, { iso, init, track: true });
    const ab = Object.keys(r.tx).map(Number).filter((t) => r.tx[t].status === "aborted");
    if (retry && ab.length) { ops = ops.concat(ab.flatMap((t) => reads(t + n).concat([{ t: t + n, op: "W", item: items[t - 1], val: 0, when }, { t: t + n, op: "C" }]))); r = mvccRun(ops, { iso, init, track: true }); }
    return { on: items.reduce((s, x) => s + r.final[x], 0), r, ab };
  };
  c.eq(doctors(2, "si", true).on, 0, "2명 SI 동시 → 0명"); c.eq(doctors(3, "si", true).on, 0, "예측 3: 3명 SI 동시 → 0명");
  c.eq(doctors(2, "si", false).on, 1, "차례로 → 1명"); c.eq(doctors(3, "si", false).on, 1, "3명 차례로 → 1명");
  c.eq(doctors(2, "si", false).r.edges.length, 0, "차례로면 rw 없음");
  [2, 3].forEach((n) => { const d = doctors(n, "ssi", true, true); c.ok(d.on >= 1 && d.ab.length >= 1, `${n}명 SSI → 철회 후 재시도, 당직 ≥ 1`); });
  c.eq(doctors(2, "ssi", true, false).on, 1, "2명 SSI → 1명");
  c.eq(F2.rw.map((e) => e.join("")).sort(), ["12b", "21a"], "그림 17-2 rw 의존 두 개"); c.eq([F2.r.final.a, F2.r.final.b], [0, 0], "그림 17-2 결과 0명");
  c.ok(!mvSerializable(parseOps("R1(a) R1(b) R2(a) R2(b) W1(a=0) W2(b=0) C1 C2").ops, F2.r, { a: 1, b: 1 }).ok, "쓰기 치우침은 직렬 가능하지 않다(그 쓰기 값으로)");
}
/* ---------- 무작위 스케줄: 실행기를 독립 방법으로 검증 ---------- */
{
  let reads = 0, ssiRuns = 0, siBad = 0, cyc = 0, fcwPairs = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const n = 2 + (seed % 3), k = 2 + (seed % 4), m = 2 + (seed % 3), S = randomSched(seed, n, k, m);
    for (const iso of ["rc", "si", "ssi"]) {
      const r = mvccRun(S.ops, { iso, init: S.init });
      // 1) 읽은 값 = 시각표 기대값
      oracleReads(r, S.init, iso === "rc" ? "rc" : "si").forEach(([i, want, got]) => { c.ok(want === got, `${iso} seed ${seed} 사건 ${i}: 기대 ${want}, 실행기 ${got}`); reads++; });
      // 2) 모든 트랜잭션이 끝난다(커밋으로 끝나는 스케줄)
      c.eq(r.waiting, [], "기다리다 남은 트랜잭션 없음");
      c.ok(Object.values(r.tx).every((T) => T.status !== "active"), "모두 커밋 또는 철회");
      // 3) 커밋한 버전만 따라가면 사슬마다 xmax가 다음 버전의 xmin이다
      Object.values(r.ver).forEach((ch) => { const com = ch.filter((v) => r.status[v.xmin] === "committed"); for (let i = 1; i < com.length; i++) c.ok(ch.indexOf(com[i - 1]) < ch.indexOf(com[i]), "커밋 버전 순서"); });
      // 4) 사이클 없는 MVSG ⇒ 직렬 가능(전수 탐색)
      const ser = mvSerializable(S.ops, r, S.init).ok, cy = mvsgCyclic(r);
      if (!cy) c.ok(ser, `${iso} seed ${seed}: MVSG 무사이클인데 직렬 불가로 판정`);
      if (cy) cyc++;
      if (iso === "ssi") { c.ok(ser && !cy, `SSI seed ${seed}: 커밋 결과가 직렬 가능`); ssiRuns++; }
      if (iso === "si" && !ser) siBad++;
      // 5) SI·SSI: 동시에 실행된 두 커밋 트랜잭션이 같은 항목을 쓰지 않는다(첫 커밋 승리)
      if (iso !== "rc") {
        const at = {}, com = {}, wrote = {};
        r.trace.forEach((e, i) => { if (!e.op) return; const t = e.op.t; if (at[t] == null && ["read", "write", "wait", "nowrite"].includes(e.kind)) at[t] = i; if (e.kind === "commit") com[t] = i; if (e.kind === "write") (wrote[t] = wrote[t] || new Set()).add(e.op.item); });
        const ts = Object.keys(com).map(Number);
        ts.forEach((a) => ts.forEach((b) => { if (a < b && !(com[a] < at[b] || com[b] < at[a])) { fcwPairs++; c.ok(![...(wrote[a] || [])].some((x) => wrote[b] && wrote[b].has(x)), `${iso} seed ${seed}: 동시 커밋 T${a}·T${b}가 같은 항목을 썼다`); } }));
      }
      // 6) RC는 교착 말고는 철회하지 않는다
      if (iso === "rc") c.ok(Object.values(r.tx).every((T) => T.status !== "aborted" || T.why === "교착 상태"), "RC 철회는 교착뿐");
    }
  }
  c.ok(reads > 2000 && ssiRuns === 400 && siBad > 0 && cyc > 0 && fcwPairs > 50, `무작위 검증 규모 reads ${reads}, SI 비직렬 ${siBad}, 동시 쌍 ${fcwPairs}`);
}
/* ---------- 직접 해보기 ---------- */
{
  let last = 0, notLast = 0;
  for (let s = 1; s <= 150; s++) {
    const p = seeProblem(s); if (!p) continue;
    const r = mvccRun(p.ops, { iso: "rc", txIso: { 3: "si" }, init: { x: 10, y: 0 } });
    const o = oracleReads(r, { x: 10, y: 0 }, { def: "rc", 3: "si" }), lastRead = o[o.length - 1];
    c.eq(p.chain[p.answer].val, lastRead[1], `seeProblem ${s}: 정답 = 시각표 기대값`);
    c.ok(p.chain.length >= 3, "사슬 3개 이상");
    p.chain.forEach((v, i) => { const j = judgeSee(p, i); c.eq(j.ok, i === p.answer, "judgeSee 판정"); c.ok(j.why.length > 8, "judgeSee 이유"); });
    c.eq(p.chain.filter((v) => isVisible(v, p.snap, p.me, p.status).vis).length, 1, "보이는 버전은 정확히 하나");
    if (p.answer === p.chain.length - 1) last++; else notLast++;
  }
  c.ok(notLast > last, `정답이 늘 마지막 버전은 아니다(${notLast} vs ${last})`);
}
/* ---------- SI vs SSI 통계(시뮬레이터 기본값) ---------- */
{
  const o = ssiStats(1, 3, 3, 3, 200), t = (x) => x.aborts + x.commits;
  c.eq(o.ssi.bad, 0, "SSI 비직렬 0"); c.ok(o.si.bad > 0, "SI 비직렬 > 0");
  const pp = (o.ssi.aborts / t(o.ssi) - o.si.aborts / t(o.si)) * 100;
  c.ok(pp > 1 && pp < 15, `SSI가 몇 퍼센트포인트 더 철회(${pp.toFixed(1)})`);
  for (let n = 2; n <= 4; n++) for (let k = 2; k <= 5; k++) for (let m = 2; m <= 4; m += 2) c.eq(ssiStats(n * 10 + k, n, k, m, 40).ssi.bad, 0, `SSI 비직렬 0 (${n},${k},${m})`);
  // 오탐: SI 결과가 직렬 가능했는데 SSI가 더 철회한 실행이 있다
  let fp = 0;
  for (let i = 0; i < 200; i++) { const S = randomSched(1000 + i, 3, 3, 3), a = mvccRun(S.ops, { iso: "si", init: S.init }), b = mvccRun(S.ops, { iso: "ssi", init: S.init }); const ab = (r) => Object.values(r.tx).filter((T) => T.status === "aborted").length; if (mvSerializable(S.ops, a, S.init).ok && ab(b) > ab(a)) fp++; }
  c.ok(fp > 0, `오탐 실행이 있다(${fp})`);
}
/* ---------- VACUUM 모형 ---------- */
{
  const base = { total: 3600, start: 600, rows: 300000, perPage: 80 };
  const a = vacuumSim(Object.assign({ rate: 80, every: 60, len: 0 }, base)), b = vacuumSim(Object.assign({ rate: 80, every: 60, len: 1800 }, base));
  c.eq(48000000 / 24000000, 2, "주문당 재고 행 2개"); c.eq(40 * 2, 80, "초당 80번");
  c.eq(a.maxDead, 80 * 60, "평소 4,800"); c.eq(b.maxDead, 80 * (1800 + 60), "긴 트랜잭션 148,800");
  c.has("80 × 60 = 4,800개", "본문"); c.has("80 × (1,800 + 60) = 148,800개", "본문");
  c.eq([a.basePages, b.pages], [3750, 5610], "3,750 → 5,610페이지"); c.has("3,750페이지)이 5,610페이지로", "본문");
  // 닫힌 식: 정점 = rate × (긴 트랜잭션이 끝난 뒤 첫 청소 시각 − 시작)
  for (const rate of [10, 50, 80, 200]) for (const every of [10, 30, 60, 300]) for (const len of [0, 300, 900, 1800, 2400]) {
    const r = vacuumSim(Object.assign({ rate, every, len }, base)), K1 = Math.ceil((600 + len + 1) / every) * every;
    const want = len === 0 ? rate * every : Math.max(rate * every, rate * (Math.min(K1, 3600) - 600));
    c.eq(r.maxDead, want, `vacuumSim 정점 rate ${rate} every ${every} len ${len}`);
    c.ok(r.dead.every(([, y]) => Number.isFinite(y) && y >= 0), "죽은 버전 수는 유한한 0 이상");
  }
  c.eq(vacuumSim({ total: 3600, rate: 0, every: 10, len: 600, start: 600, rows: 300000 }).maxDead, 0, "갱신 0");
  const q = vacuumSim({ total: 3600, rate: 50, every: 1, len: 1200, start: 600, rows: 0 });
  c.ok(q.maxDead >= 60000 && q.maxDead <= 50 * 1201, "퀴즈 5: 약 60,000"); c.has("50 × 1,200초 = 60,000개", "퀴즈 5 본문");
  c.ok(c.html.includes("\\approx u \\times (L + V)"), "식 u × (L + V)");
  // 식의 확인: 긴 트랜잭션이 청소 시각에 맞춰 끝나지 않아도 정점은 u × (L + V)를 넘지 않고 u × L보다 작지 않다
  for (const len of [300, 900, 1800]) for (const every of [10, 60, 300]) { const r = vacuumSim(Object.assign({ rate: 80, every, len }, base)); c.ok(r.maxDead <= 80 * (len + every) && r.maxDead >= 80 * len, `u × (L + V) 범위 ${len}, ${every}`); }
}
c.done();
