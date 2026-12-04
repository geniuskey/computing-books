/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("deadlock");
const E = ["exState", "exRunnable", "exStep", "exOutcome"];
const exCount = c.fn("exCount", E), exPath = c.fn("exPath", E.concat("exCount")), exStep = c.fn("exStep"), exState = c.fn("exState"), exRunnable = c.fn("exRunnable", []), exOutcome = c.fn("exOutcome", ["exRunnable"]);
const twoLockPrograms = c.fn("twoLockPrograms"), detect = c.fn("detect"), safety = c.fn("safety"), bankerRequest = c.fn("bankerRequest", ["safety"]);
const philoSim = c.fn("philoSim"), invSim = c.fn("invSim"), ragCycle = c.fn("ragCycle");
const v3 = (a) => `(${a.join(", ")})`;
const perms = (xs) => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => perms(xs.filter((_, j) => j !== i)).map((p) => [x].concat(p))));

/* ---------------------------------------------------- 1. 락 두 개, 두 스레드 */
// 엔진과 별개로: 스레드마다 [잡기 X, 일 k번, 잡기 Y, 일, 풀기 Y, 풀기 X]를 정의대로 따라가 끝난 순서와 멈춘 순서를 센다
function indep(k, same) {
  const prog = (x, y) => [["L", x]].concat(Array(k).fill(["W"]), [["L", y], ["W"], ["U", y], ["U", x]]);
  const P = [prog("A", "B"), same ? prog("A", "B") : prog("B", "A")];
  const go = (pc, own) => {
    const can = [0, 1].filter((i) => pc[i] < P[i].length && !(P[i][pc[i]][0] === "L" && own[P[i][pc[i]][1]] != null));
    if (!can.length) return pc.every((p, i) => p === P[i].length) ? [1, 0] : [0, 1];
    let ok = 0, st = 0;
    for (const i of can) {
      const [op, m] = P[i][pc[i]], o2 = Object.assign({}, own);
      if (op === "L") o2[m] = i; if (op === "U") delete o2[m];
      const r = go(pc.map((p, j) => (j === i ? p + 1 : p)), o2); ok += r[0]; st += r[1];
    }
    return [ok, st];
  };
  return go([0, 0], {});
}
function brute(p) { const r = { ok: 0, stuck: 0, error: 0 }; const go = (s) => { const o = exOutcome(p.code, s); if (o) { r[o]++; return; } p.code.forEach((_, i) => { if (exRunnable(p.code, s, i)) go(exStep(p.code, s, i)); }); }; go(exState(p.code, p.init)); return r; }
const TL = [[6, 2], [12, 6], [28, 20], [80, 70], [264, 252]];
for (let k = 0; k <= 4; k++) {
  const p = twoLockPrograms(k, false), n = exCount(p.code, p.init), b = brute(p), h = indep(k, false);
  c.ok(n.total === TL[k][0] && n.stuck === TL[k][1] && n.error === 0, `k=${k}: ${TL[k][0]}가지 중 ${TL[k][1]}가지 교착`);
  c.ok(b.ok === n.ok && b.stuck === n.stuck, `k=${k}: 메모 없는 전수 탐색과 같다`);
  c.ok(h[0] === n.ok && h[1] === n.stuck, `k=${k}: 엔진 없는 독립 계산과 같다`);
  const s = twoLockPrograms(k, true), ns = exCount(s.code, s.init), hs = indep(k, true);
  c.ok(ns.total === 2 && ns.stuck === 0 && hs[0] === 2 && hs[1] === 0, `k=${k}: 같은 순서면 2가지, 교착 0`);
  if (n.stuck) { const path = exPath(p.code, p.init, "stuck"); let st = exState(p.code, p.init); for (const i of path) st = exStep(p.code, st, i); c.ok(exOutcome(p.code, st) === "stuck", `k=${k}: 재생 경로는 교착으로 끝난다`); }
}
c.has(`교착으로 끝나는 순서는 ${TL.slice(0, 4).map(([t, s]) => `${t}가지 중 ${s}가지`).join(", ")}로 비율이 커진다`, "시뮬레이터 안내");
c.has(`가능한 순서 ${TL[1][0]}가지 중 ${TL[1][1]}가지가 교착이다`, "예측 해설");
c.ok(TL[1][1] / TL[1][0] === 0.5, "k=1은 50%"); c.has("50%", "예측 보기");
c.has("동작 수와 관계없이 가능한 순서가 2가지뿐이고 교착은 0이다", "같은 순서");
c.ok(c.html.includes('id="tl-k" min="0" max="4" value="1"'), "슬라이더 기본값 1, 범위 0~4");

/* ---------------------------------------------------- 2. 자원 할당 그래프와 탐지 */
// 정의대로: 모든 순서를 한 번씩 훑어 끝낼 수 있는 프로세스를 모은다. 탐지가 끝낸 집합이 그 합집합과 같아야 한다
function bruteFinish(hold, req, total) {
  const n = hold.length, best = new Set();
  for (const p of perms(OS.range(n))) {
    const work = total.map((t, j) => t - hold.reduce((s, a) => s + a[j], 0)), fin = new Set();
    for (let round = 0; round < n; round++) for (const i of p) if (!fin.has(i) && req[i].every((r, j) => r <= work[j])) { fin.add(i); hold[i].forEach((x, j) => { work[j] += x; }); }
    fin.forEach((i) => best.add(i));
  }
  return OS.range(n).filter((i) => !best.has(i));
}
const r = OS.rng(10);
function randState(total) {
  const n = 4, m = total.length, hold = OS.range(n, () => Array(m).fill(0)), req = OS.range(n, () => Array(m).fill(0));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const v = r.int(3); const used = hold.reduce((s, a) => s + a[j], 0); if (v === 1 && used < total[j]) hold[i][j] = 1; else if (v >= 1) req[i][j] = 1; }
  return { hold, req };
}
let single = 0, singleDead = 0, multiCycleLive = 0;
for (let t = 0; t < 3000; t++) {
  const total = t % 2 ? [1, 1, 1] : [1 + r.int(2), 1 + r.int(2), 1 + r.int(2)], { hold, req } = randState(total), d = detect(hold, req, total), cyc = ragCycle(hold, req);
  c.eq(d.deadlocked, bruteFinish(hold, req, total), `탐지 = 전수 탐색 (${t})`);
  if (cyc) { // 찾은 순환이 실제 간선을 따라간다
    const n = hold.length; c.ok(cyc.every((u, k) => { const v = cyc[(k + 1) % cyc.length]; return u < n ? v >= n && req[u][v - n] > 0 : v < n && hold[v][u - n] > 0; }), "순환은 그래프의 간선");
  }
  if (total.every((x) => x === 1)) { single++; if (d.deadlocked.length) singleDead++; c.ok(!!cyc === d.deadlocked.length > 0, "인스턴스 하나: 순환 ⇔ 교착"); }
  else { if (d.deadlocked.length) c.ok(!!cyc, "여러 인스턴스: 교착 ⇒ 순환"); if (cyc && !d.deadlocked.length) multiCycleLive++; }
}
c.ok(singleDead > 50 && multiCycleLive > 20, `무작위 상태가 두 경우를 모두 포함 (${singleDead}, ${multiCycleLive})`);
{ // 미리 만든 상황(셀 0 없음, 1 쥠, 2 요청)
  const M = (cell) => ({ hold: cell.map((x) => x.map((v) => +(v === 1))), req: cell.map((x) => x.map((v) => +(v === 2))) });
  const dead = M([[1, 2, 0], [0, 1, 2], [2, 0, 1], [0, 0, 0]]), live = M([[1, 2, 0], [2, 1, 0], [0, 1, 0], [0, 0, 0]]), none = M([[1, 0, 0], [2, 1, 0], [0, 2, 1], [0, 0, 0]]);
  c.ok(c.html.includes("dead: { inst: \"111\", cell: [[1, 2, 0], [0, 1, 2], [2, 0, 1], [0, 0, 0]] }") && c.html.includes("live: { inst: \"121\", cell: [[1, 2, 0], [2, 1, 0], [0, 1, 0], [0, 0, 0]] }"), "미리 만든 상황이 쪽과 같다");
  const d1 = detect(dead.hold, dead.req, [1, 1, 1]); c.eq(d1.deadlocked, [0, 1, 2], "순환 = 교착: P1~P3"); c.ok(!!ragCycle(dead.hold, dead.req), "순환 있음");
  const d2 = detect(live.hold, live.req, [1, 2, 1]); c.eq(d2.deadlocked, [], "R2 둘: 교착 없음"); c.ok(!!ragCycle(live.hold, live.req), "R2 둘: 순환은 있음"); c.eq(d2.order, [2, 3, 0, 1], "P3, P4, P1, P2 순으로 끝난다");
  const d3 = detect(none.hold, none.req, [1, 1, 1]); c.ok(!ragCycle(none.hold, none.req) && !d3.deadlocked.length, "순환 없음");
  // 해볼 것 ①: P3의 R1 요청을 지우면 P3이 먼저, 이어 P2, P1이 끝난다
  dead.req[2][0] = 0; const d4 = detect(dead.hold, dead.req, [1, 1, 1]); c.ok(!d4.deadlocked.length && !ragCycle(dead.hold, dead.req), "요청을 지우면 순환이 끊긴다");
  const o = d4.order.filter((i) => i < 3); c.eq(o, [2, 1, 0], "P3 → P2 → P1"); c.has("P3이 먼저 끝난 뒤 P2와 P1이 차례로 끝난다", "해볼 것 ①");
  // 해볼 것 ②: 인스턴스를 모두 1개로 바꾸면 P3의 할당이 요청으로 바뀌고 교착
  const l1 = M([[1, 2, 0], [2, 1, 0], [0, 2, 0], [0, 0, 0]]); c.eq(detect(l1.hold, l1.req, [1, 1, 1]).deadlocked, [0, 1, 2], "모두 1개면 교착");
  // 퀴즈 3: 프린터 둘(R1), 스캐너 하나(R2). P1 R1 쥠·R2 요청, P2 R2 쥠·R1 요청, P3 R1 쥠
  const q = detect([[1, 0], [0, 1], [1, 0]], [[0, 1], [1, 0], [0, 0]], [2, 1]); c.eq(q.deadlocked, [], "퀴즈 3: 교착 아님"); c.eq(q.order, [2, 1, 0], "퀴즈 3: P3 → P2 → P1");
  c.ok(!!ragCycle([[1, 0], [0, 1], [1, 0]], [[0, 1], [1, 0], [0, 0]]), "퀴즈 3: 순환은 있다");
}

/* ---------------------------------------------------- 3. 은행원 알고리즘 */
const AV = [3, 1, 2], AL = [[1, 1, 0], [3, 0, 2], [2, 1, 1], [0, 2, 2]], MX = [[5, 3, 2], [4, 2, 2], [3, 2, 2], [2, 3, 4]];
const NEED = MX.map((m, p) => m.map((x, j) => x - AL[p][j])), TOTAL = AV.map((a, j) => a + AL.reduce((s, x) => s + x[j], 0));
c.eq(TOTAL, [9, 5, 7], "총량 (9, 5, 7)"); c.has("자원 A, B, C는 모두 9개, 5개, 7개이고, 위처럼 나눠 준 뒤 가용량은 (3, 1, 2)다", "총량과 가용량");
c.ok(c.html.includes("avail: [3, 1, 2], alloc: [[1, 1, 0], [3, 0, 2], [2, 1, 1], [0, 2, 2]], max: [[5, 3, 2], [4, 2, 2], [3, 2, 2], [2, 3, 4]]"), "시뮬레이터 초기 상태가 표와 같다");
AL.forEach((a, p) => c.has(`P${p + 1} ${a.join(", ")} ${MX[p].join(", ")} ${NEED[p].join(", ")}`, `표 P${p + 1}`));
const S0 = safety(AV, AL, NEED); c.ok(S0.safe, "처음 상태는 안전"); c.eq(S0.order, [2, 0, 1, 3], "P3 → P1 → P2 → P4");
c.has("안전 순서 P3 → P1 → P2 → P4가 있으므로", "안전 순서");
{ const w = AV.slice(), seq = []; for (const i of S0.order) { AL[i].forEach((x, j) => { w[j] += x; }); seq.push(v3(w)); } c.eq(seq, ["(5, 2, 3)", "(6, 3, 3)", "(9, 3, 5)", "(9, 5, 7)"], "가용량의 변화");
  c.has(`가용량이 ${seq[0]}이 되고`, "P3 뒤"); c.has(`P1이 끝나면 ${seq[1]}, 다음 P2가 끝나면 ${seq[2]}, 마지막으로 P4가 끝나면 ${seq[3]}로`, "이어지는 가용량"); }
c.eq(OS.range(4).filter((p) => NEED[p].every((x, j) => x <= AV[j])), [2, 3], "처음에 채울 수 있는 것은 P3과 P4"); c.has("남은 요구를 채울 수 있는 프로세스는 P3과 P4다", "처음 후보");
// 24가지 순서를 모두 따져 안전 순서를 찾는다
const safeSeqs = (av, al, nd) => perms(OS.range(al.length)).filter((p) => { const w = av.slice(); return p.every((i) => { if (!nd[i].every((x, j) => x <= w[j])) return false; al[i].forEach((x, j) => { w[j] += x; }); return true; }); });
const seqs = safeSeqs(AV, AL, NEED); c.ok(seqs.length > 0 && seqs.every((p) => p[0] === 2 || p[0] === 3), `안전 순서 ${seqs.length}가지, 모두 P3이나 P4부터`);
c.ok(seqs.some((p) => p.join() === S0.order.join()), "찾은 순서가 전수 탐색에 있다");
{ const a = bankerRequest(AV, AL, MX, 1, [1, 1, 0]); c.ok(!a.ok && a.why === "unsafe", "P2 (1, 1, 0): 안전하지 않음"); c.eq(a.avail, [2, 0, 2], "들어주면 (2, 0, 2)");
  const n2 = NEED.map((x, p) => x.map((v, j) => v - (p === 1 ? [1, 1, 0][j] : 0))); c.ok(n2.every((x) => x[1] >= 1), "모두 B가 1개 이상 필요"); c.eq(safeSeqs(a.avail, a.alloc, n2), [], "전수 탐색도 안전 순서 없음");
  c.has("들어주면 가용량이 (2, 0, 2)가 된다", "예측 해설"); c.has("네 프로세스 모두 남은 요구에 B가 1개 이상 있다", "예측 해설"); }
{ const a = bankerRequest(AV, AL, MX, 3, [1, 0, 1]); c.ok(a.ok && a.why === "safe", "P4 (1, 0, 1): 허락"); c.eq(a.order, [2, 0, 1, 3], "P4 요청 뒤에도 P3 → P1 → P2 → P4"); c.eq(a.avail, [2, 1, 1], "가용량 (2, 1, 1)");
  c.has("P4의 (1, 0, 1) 요청은 들어줘도 P3 → P1 → P2 → P4 순서가 남아 허락된다", "예측 해설"); }
c.ok(bankerRequest(AV, AL, MX, 1, [2, 0, 0]).why === "need" && bankerRequest(AV, AL, MX, 0, [4, 0, 0]).why === "wait", "한도 초과와 자원 부족");
c.ok(c.html.includes('<button data-value="1" class="on">P2</button>') && c.html.includes('id="bk-a" min="0" max="4" value="1"') && c.html.includes('id="bk-b" min="0" max="4" value="1"') && c.html.includes('id="bk-c" min="0" max="4" value="0"'), "시뮬레이터 첫 요청은 P2 (1, 1, 0)");
// 무작위 상태에서 안전 검사 = 24가지 순서 전수 탐색
for (let t = 0; t < 2000; t++) {
  const mx = OS.range(4, () => OS.range(3, () => r.int(6))), al = mx.map((m) => m.map((x) => r.int(x + 1))), av = OS.range(3, () => r.int(4)), nd = mx.map((m, p) => m.map((x, j) => x - al[p][j]));
  const s = safety(av, al, nd), ps = safeSeqs(av, al, nd);
  c.ok(s.safe === ps.length > 0, `안전 검사 = 전수 탐색 (${t})`);
  if (s.safe) c.ok(ps.some((p) => p.join() === s.order.join()), "찾은 순서는 안전 순서");
}

/* ---------------------------------------------------- 4. 우선순위 역전 */
for (let cs = 2; cs <= 8; cs++) for (let m = 0; m <= 20; m++) {
  const a = invSim(cs, m, "none"), b = invSim(cs, m, "inherit"), d = invSim(cs, m, "ceiling");
  c.ok(a.hWait === cs - 1 + m && a.hByM === m, `대책 없음: 기다림 = 남은 임계 구역 + M (cs=${cs}, m=${m})`);
  c.ok(b.hWait === cs - 1 && b.hByM === 0, `상속: 기다림 = 남은 임계 구역 (cs=${cs}, m=${m})`);
  c.ok(d.hWait === cs - 1 && d.hByM === 0 && d.line.slice(1, 1 + cs).every((x) => x.id === "L"), `천장: L이 임계 구역을 끝까지 (cs=${cs}, m=${m})`);
}
{ const a = invSim(4, 10, "none"), b = invSim(4, 10, "inherit"), d = invSim(4, 10, "ceiling");
  c.ok(a.hResponse === 17 && a.hWait === 13 && a.hByM === 10 && a.hFinish === 19, "대책 없음 17/13/10, 19 ms에 끝");
  c.ok(b.hResponse === 7 && b.hWait === 3 && b.hFinish === 9 && d.hResponse === 7 && d.hWait === 3, "상속·천장 7/3, 9 ms에 끝");
  c.ok(invSim(4, 20, "none").hWait === 23, "M 20 ms면 23 ms");
  c.has(`${a.hWait} ms에서 ${invSim(4, 20, "none").hWait} ms로 정확히 10 ms 늘어난다`, "예측 해설"); c.has(`우선순위 상속을 쓰면 M과 관계없이 ${b.hWait} ms다`, "예측 해설");
  c.has(`H 응답 ${a.hResponse} ms`, "그림 10-4 대책 없음"); c.has(`H 응답 ${b.hResponse} ms`, "그림 10-4 상속");
  c.has(`M의 10 ms와 L의 남은 임계 구역 3 ms를 기다려 ${a.hFinish} ms에야 끝난다(응답 ${a.hResponse} ms)`, "그림 10-4 설명");
  c.has(`H는 ${b.hFinish} ms에 끝난다(응답 ${b.hResponse} ms)`, "그림 10-4 설명");
  c.has("L의 남은 임계 구역 3 ms에 M의 길이를 더한 값이다", "예측 해설");
  // 그림 10-4의 막대를 invSim으로 다시 그려 쪽의 SVG와 글자 그대로 맞춘다
  let svg = "";
  [["none", 60], ["inherit", 150]].forEach(([p, y]) => {
    const segs = [];
    invSim(4, 10, p).line.forEach((x, t) => { const k = x.id + (x.cs ? "*" : "") + (x.boosted ? "^" : ""); const g = segs[segs.length - 1]; if (g && g.k === k) g.e = t + 1; else segs.push({ k, id: x.id, cs: x.cs, b: x.boosted, s: t, e: t + 1 }); });
    segs.forEach((g) => { if (!g.id) return; const x = 110 + g.s * 32, w = (g.e - g.s) * 32, col = { H: "c1", M: "c2", L: "c3" }[g.id];
      svg += `<rect x="${x}" y="${y}" width="${w}" height="40" rx="3" style="fill:var(--${col})"/>`;
      if (g.cs) svg += `<rect x="${x}" y="${y - 9}" width="${w}" height="5" rx="2" class="f-acc"/>`;
      svg += `<text x="${x + w / 2}" y="${y + 25}" text-anchor="middle" class="t" style="fill:var(--bg-elev);font-weight:700">${g.id}${g.b ? "↑" : ""}</text>`; });
  });
  c.ok(c.html.includes(svg), "그림 10-4 막대 = invSim(4, 10)");
  c.ok(invSim(4, 10, "none").line.length === 20, "그림 10-4는 20 ms");
}
// 퀴즈 6(정의대로): 상속이면 임계 구역 5 ms, 대책이 없으면 M 30 ms를 더해 35 ms
c.has("H는 L의 임계 구역 5 ms만 기다린다", "퀴즈 6"); c.has("M의 30 ms까지 더해 35 ms다", "퀴즈 6");
c.has("1997년 7월 4일", "패스파인더 착륙일");

/* ---------------------------------------------------- 5. 식사하는 철학자 */
const dead = (n, s, t, sync, seed) => OS.range(200, (i) => philoSim(n, s, 1000, seed * 1000 + i, sync, t)).filter((x) => x.dead >= 0).length;
{ const d = [1, 2, 3, 4, 5].map((s) => dead(5, "left", 4, false, s)); c.ok(d.every((x) => x > 0 && x <= 5), `왼쪽 먼저, 5명, 최대 4틱: 200번 중 몇 번 (${d.join(", ")})`); c.has("200번 중 몇 번만 교착에 빠진다", "해볼 것 ①"); }
c.ok(c.html.includes('id="ph-n" min="2" max="8" value="5"') && c.html.includes('id="ph-t" min="2" max="12" value="4"'), "시뮬레이터 기본값 5명, 4틱");
for (let n = 2; n <= 8; n++) c.ok(dead(n, "left", 4, true, 1) === 200, `동시에 배고프면 왼쪽 먼저는 매번 교착 (n=${n})`);
c.has("‘모두 동시에 배고파지기’를 켜면 왼쪽 먼저 규칙은 매번 교착한다", "해볼 것 ②");
{ let bad = 0; for (const s of ["ordered", "waiter", "trylock"]) for (let n = 2; n <= 8; n++) for (const t of [2, 4, 8, 12]) for (const y of [false, true]) bad += dead(n, s, t, y, 1); c.ok(bad === 0, "나머지 세 규칙은 교착하지 않는다"); }
c.ok(c.html.includes("p.back = sync ? 1 : r.int(3)"), "내려놓은 뒤 0~2틱 쉰다"); c.has("0~2틱을 무작위로 쉰다", "해볼 것 ③");
{ const x = philoSim(5, "trylock", 1000, 1000, false, 4); c.ok(x.dead < 0 && x.putdowns > 0, "내려놓기 규칙은 헛수고가 생긴다"); }
c.done();
