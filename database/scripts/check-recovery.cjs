/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 18장 로그와 장애 회복: 본문 숫자, 그림 18-2~18-4, 장 안의 ARIES 실행기를 무작위 작업과 모든 장애 시점(회복 중 장애 포함)에서
   “커밋된 것만” 반영한 독립 기대값과 비교하고, 그룹 커밋은 대기열 이론식과, 정책 표는 정의와 비교한다.
   node database/scripts/check-recovery.cjs --print [폴더]   그림 SVG를 출력하거나 폴더에 쓴다 */
const { DB, check } = require("./lib/chapter.cjs");

const c = check("recovery");
const fn = (n, d) => c.fn(n, d);
const walRun = fn("walRun"), crashAt = fn("crashAt"), redoDecision = fn("redoDecision");
const ariesRecover = fn("ariesRecover", ["redoDecision"]), crashDuringRecovery = fn("crashDuringRecovery"), committedOnly = fn("committedOnly");
const genWorkload = fn("genWorkload"), bookWorkload = fn("bookWorkload"), groupCommit = fn("groupCommit"), ckptSim = fn("ckptSim"), needsAt = fn("needsAt");
const policyStats = fn("policyStats", ["genWorkload", "walRun", "needsAt", "crashAt", "ariesRecover", "redoDecision", "committedOnly"]);
const walViolations = fn("walViolations", ["genWorkload", "walRun", "crashAt", "ariesRecover", "redoDecision"]);
const redoProblem = fn("redoProblem", ["genWorkload", "walRun", "crashAt", "ariesRecover", "redoDecision"]);

// 독립 기대값: 작업 목록에서 장애 전에 커밋을 마친 트랜잭션의 갱신만 순서대로 적용한다
const oracle = (acts, init, k) => { const v = Object.assign({}, init), done = new Set(); acts.slice(0, k).forEach((a) => { if (a.a === "C") done.add(a.t); }); acts.slice(0, k).forEach((a) => { if (a.a === "U" && done.has(a.t)) v[a.page] = a.val; }); return v; };
const same = (a, b) => Object.keys(b).every((p) => a[p] === b[p]) && Object.keys(a).length === Object.keys(b).length;
const B = bookWorkload(), BR = walRun(B.acts, { init: B.init }), BC = crashAt(BR, B.acts.length), BRR = ariesRecover(BC);

/* ---------- 그림 ---------- */
const FIGS = (function () {
  const KO = { update: "갱신", commit: "커밋", abort: "철회", end: "끝", CLR: "CLR", begin_ckpt: "체크포인트 시작", end_ckpt: "체크포인트 끝" };
  const box = (x, y, w, h, cls, t, sub) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" class="${cls}"/><text x="${x + w / 2}" y="${y + (sub ? h / 2 - 3 : h / 2 + 5)}" text-anchor="middle" class="t" style="font-weight:700">${t}</text>` + (sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 15}" text-anchor="middle" class="t-dim" style="font-size:12px">${sub}</text>` : "");
  const arrowV = (x, y1, y2, cls, label, lx) => `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2 - 9}" class="${cls}" stroke-width="2"/><polygon points="${x},${y2} ${x - 5},${y2 - 9} ${x + 5},${y2 - 9}" class="f-acc"/><text x="${lx}" y="${(y1 + y2) / 2 + 4}" class="t-acc" style="font-size:12.5px;font-weight:700">${label}</text>`;
  // 그림 18-1: 저장소(개념도)
  function fig1() {
    let s = `<rect x="20" y="20" width="720" height="110" rx="10" class="f-warn-soft s-line"/><text x="36" y="42" class="t" style="font-weight:700">휘발성(메모리): 장애 때 사라진다</text>`;
    s += box(60, 56, 260, 60, "f-surface s-line", "버퍼 풀", "더티 페이지(pageLSN)") + box(440, 56, 260, 60, "f-surface s-line", "로그 버퍼", "아직 내보내지 않은 레코드");
    s += `<rect x="20" y="200" width="720" height="110" rx="10" class="f-ok-soft s-line"/><text x="36" y="222" class="t" style="font-weight:700">비휘발성(디스크): 장애 뒤에도 남는다</text>`;
    s += box(60, 236, 260, 60, "f-surface s-line", "데이터 파일", "페이지 · 마스터 레코드") + box(440, 236, 260, 60, "f-surface s-line", "로그 파일", "flushedLSN까지");
    s += arrowV(190, 118, 234, "s-acc", "② 페이지 쓰기(아무 때나)", 200) + arrowV(570, 118, 234, "s-acc", "① 로그 먼저, 커밋 전 fsync", 580);
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 760 320" style="min-width:560px" role="img" aria-label="버퍼 풀과 로그 버퍼는 휘발성, 데이터 파일과 로그 파일은 비휘발성이며 로그가 페이지보다 먼저 디스크로 간다">${s}</svg></div>` };
  }
  // 그림 18-2: 교과서 예의 로그
  function fig2() {
    const log = BR.log, flushed = BR.states[BR.states.length - 1].flushed, X = [40, 92, 140, 215, 300, 380];
    let s = ["LSN", "prev", "T", "종류", "페이지", "이전 → 새"].map((h, i) => `<text x="${X[i]}" y="24" text-anchor="middle" class="t-dim" style="font-weight:700;font-size:12.5px">${h}</text>`).join("");
    const Y = (lsn) => 46 + (lsn - 1) * 21;
    log.forEach((r) => {
      const y = Y(r.lsn), lost = r.lsn > flushed, st = lost ? ' style="font-size:12.5px;opacity:.45"' : ' style="font-size:12.5px"';
      const cells = [r.lsn, r.prev || "—", r.t ? "T" + r.t : "", KO[r.type], r.page || "", r.type === "update" ? `${r.before} → ${r.after}` : r.type === "end_ckpt" ? `DPT {${Object.keys(r.dpt).map((p) => p + ": " + r.dpt[p]).join(", ")}}` : ""];
      s += cells.map((v, i) => `<text x="${X[i]}" y="${y}" text-anchor="middle" class="t-mono"${i === 2 && r.t ? ` style="font-size:12.5px;font-weight:700;fill:var(--c${r.t})${lost ? ";opacity:.45" : ""}"` : st}>${v}</text>`).join("");
    });
    const cut = Y(flushed) + 8;
    s += `<line x1="16" y1="${cut}" x2="470" y2="${cut}" style="stroke:var(--bad)" stroke-width="1.6" stroke-dasharray="6 4"/><text x="474" y="${cut + 4}" class="t-dim" style="font-size:12px">flushedLSN ${flushed}: 이 위까지 디스크</text>`;
    // T2의 prevLSN 사슬(마지막 안정 레코드에서)
    const t2 = log.filter((r) => r.t === 2 && r.lsn <= flushed);
    let cur = t2[t2.length - 1];
    const chain = [];
    while (cur) { chain.push(cur.lsn); cur = cur.prev ? log[cur.prev - 1] : null; }
    for (let i = 0; i + 1 < chain.length; i++) {
      const y1 = Y(chain[i]) - 4, y2 = Y(chain[i + 1]) - 4, xr = 470 + 22 * (i + 1);
      s += `<path d="M 448 ${y1} C ${xr} ${y1}, ${xr} ${y2}, 456 ${y2}" fill="none" style="stroke:var(--c2)" stroke-width="1.8"/><polygon points="448,${y2} 457,${y2 - 4} 457,${y2 + 4}" style="fill:var(--c2)"/>`;
    }
    s += `<text x="560" y="${(Y(chain[0]) + Y(chain[chain.length - 1])) / 2}" class="t-dim" style="font-size:12px">T2의 prevLSN 사슬 ${chain.join(" → ")}</text>`;
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 760 330" style="min-width:600px" role="img" aria-label="교과서 예의 로그 레코드 13개와 디스크에 내보낸 경계, T2의 prevLSN 사슬">${s}</svg></div>`, flushed, chain };
  }
  // 그림 18-3: 그룹 커밋 시간표
  function fig3() {
    const A = [0.3, 0.9, 1.2, 2.1, 2.4, 2.6, 2.8, 4.6], F = 1, g = groupCommit({ arrivals: A, fsync: F, group: true }), one = groupCommit({ arrivals: A, fsync: F, group: false });
    const X = (t) => +(70 + t * 72).toFixed(1);
    let s = `<text x="12" y="44" class="t-dim" style="font-size:12.5px">도착</text><text x="12" y="106" class="t-dim" style="font-size:12.5px">그룹</text><text x="12" y="176" class="t-dim" style="font-size:12.5px">하나씩</text>`;
    s += `<line x1="${X(0)}" y1="210" x2="${X(9)}" y2="210" class="s-axis"/>` + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((t) => `<line x1="${X(t)}" y1="206" x2="${X(t)}" y2="214" class="s-axis"/><text x="${X(t)}" y="230" text-anchor="middle" class="t-dim" style="font-size:11.5px">${t}</text>`).join("") + `<text x="${X(9)}" y="246" text-anchor="end" class="t-dim" style="font-size:12px">시간(ms)</text>`;
    A.forEach((t, i) => { s += `<line x1="${X(t)}" y1="30" x2="${X(t)}" y2="58" class="s-acc" stroke-width="2"/><text x="${X(t)}" y="24" text-anchor="middle" class="t-mono" style="font-size:11px">${i + 1}</text>`; });
    g.batches.forEach((b) => { s += `<rect x="${X(b.start)}" y="88" width="${+(X(b.end) - X(b.start) - 2).toFixed(1)}" height="28" rx="4" style="fill:var(--c2)"/><text x="${(X(b.start) + X(b.end)) / 2}" y="107" text-anchor="middle" class="t-mono" style="font-size:11.5px;fill:var(--on-accent)">${Array.from({ length: b.to - b.from }, (_, k) => b.from + k + 1).join("·")}</text>`; });
    one.batches.forEach((b) => { s += `<rect x="${X(b.start)}" y="158" width="${+(X(b.end) - X(b.start) - 2).toFixed(1)}" height="28" rx="4" style="fill:var(--c1)"/><text x="${(X(b.start) + X(b.end)) / 2}" y="177" text-anchor="middle" class="t-mono" style="font-size:11.5px;fill:var(--on-accent)">${b.from + 1}</text>`; });
    const f2 = (x) => x.toFixed(2);
    s += `<text x="${X(5.7)}" y="107" class="t" style="font-size:12.5px">fsync ${g.syncs}번 · 평균 지연 ${f2(g.mean)} ms</text><text x="${X(9)}" y="146" text-anchor="end" class="t" style="font-size:12.5px">fsync ${one.syncs}번 · 평균 지연 ${f2(one.mean)} ms</text>`;
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 760 256" style="min-width:600px" role="img" aria-label="커밋 여덟 건의 도착 시각과 그룹 커밋의 fsync 다섯 번, 하나씩 할 때의 fsync 여덟 번">${s}</svg></div>`, g, one };
  }
  // 그림 18-4: ARIES 세 단계가 읽는 구간
  function fig4() {
    const rr = BRR, end = BC.log.length, X = (l) => 70 + (l - 1) * 56, oldest = Math.min(...BC.log.filter((r) => rr.losers.includes(r.t) && r.type === "update").map((r) => r.lsn));
    let s = `<line x1="${X(1) - 20}" y1="200" x2="${X(end) + 20}" y2="200" class="s-axis"/>`;
    for (let l = 1; l <= end; l++) s += `<line x1="${X(l)}" y1="195" x2="${X(l)}" y2="205" class="s-axis"/><text x="${X(l)}" y="222" text-anchor="middle" class="t-mono" style="font-size:12px">${l}</text>`;
    s += `<text x="${X(end) + 20}" y="242" text-anchor="end" class="t-dim" style="font-size:12px">LSN(디스크에 남은 로그)</text>`;
    const bar = (y, a, b, label, rev, col) => {
      const x1 = X(rev ? b : a), x2 = X(rev ? a : b), dir = x2 > x1 ? 1 : -1;
      return `<line x1="${x1}" y1="${y}" x2="${x2 - dir * 9}" y2="${y}" style="stroke:${col}" stroke-width="3"/><polygon points="${x2},${y} ${x2 - dir * 10},${y - 5.5} ${x2 - dir * 10},${y + 5.5}" style="fill:${col}"/><circle cx="${x1}" cy="${y}" r="4.5" style="fill:${col}"/><text x="${Math.min(x1, x2)}" y="${y - 10}" class="t" style="font-size:12.5px;font-weight:700">${label}</text>`;
    };
    s += bar(52, BC.master, end, `분석: 체크포인트 ${BC.master} → ${end}`, false, "var(--c1)");
    s += bar(102, rr.redoStart, end, `재실행: 최소 recLSN ${rr.redoStart} → ${end} (적용 ${rr.redone}, 건너뜀 ${rr.skipped})`, false, "var(--c2)");
    s += bar(152, oldest, end, `취소: ${end} → ${oldest} (T${rr.losers.join(", T")}, CLR ${rr.clrs}개)`, true, "var(--c3)");
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 760 250" style="min-width:600px" role="img" aria-label="분석은 체크포인트부터, 재실행은 최소 recLSN부터 로그 끝까지 앞으로, 취소는 로그 끝에서 패자의 가장 오래된 레코드까지 거꾸로 읽는다">${s}</svg></div>`, oldest };
  }
  return { fig1, fig2, fig3, fig4 };
})();

if (process.argv[2] === "--print") {
  const fs = require("node:fs"), dir = process.argv[3];
  ["fig1", "fig2", "fig3", "fig4"].forEach((f, i) => { const s = FIGS[f]().s; if (dir) fs.writeFileSync(`${dir}/fig18-${i + 1}.svg`, s); else console.log(`\n==== ${f}\n${s}`); });
  process.exit(0);
}

const F2 = FIGS.fig2(), F3 = FIGS.fig3(), F4 = FIGS.fig4();
["fig1", "fig2", "fig3", "fig4"].forEach((f, i) => c.ok(c.html.includes(FIGS[f]().s), `그림 ${f} SVG가 생성기와 같다`));
c.has("그림 18-4.", "그림 번호");

/* ---------- 교과서 예 ---------- */
{
  c.eq(BR.log.length, 13, "레코드 13개"); c.eq(F2.flushed, 12, "flushedLSN 12"); c.eq(BC.master, 6, "마스터 레코드 6");
  c.eq(Object.keys(BC.disk).sort().map((p) => [p, BC.disk[p].val, BC.disk[p].lsn]), [["A", 11, 2], ["B", 21, 1], ["C", 32, 12], ["D", 41, 3]], "장애 순간 디스크");
  c.has("A = 11(pageLSN 2), B = 21(1), C = 32(12), D = 41(3)", "본문 디스크");
  c.eq(BR.log[6].dpt, { B: 1 }, "체크포인트 DPT {B: 1}"); c.eq(Object.keys(BR.log[6].tt), ["2"], "체크포인트 TT T2"); c.has("DPT {B: 1}", "본문");
  c.eq(BRR.dptAfter, { B: 1, C: 8, A: 9 }, "분석 뒤 DPT"); c.eq(BRR.losers, [2], "패자 T2"); c.has("C(recLSN 8)와 A(recLSN 9)", "본문");
  c.eq([BRR.redoStart, BRR.redone, BRR.skipped, BRR.clrs], [1, 1, 5, 3], "재실행 1 · 건너뜀 5 · CLR 3");
  const rs = BRR.steps.filter((s) => s.phase === "redo" && s.act !== "start");
  c.eq(rs.map((s) => [s.lsn, s.rule]), [[1, 3], [2, 2], [3, 1], [8, 3], [9, 4], [12, 3]], "재실행 판정과 이유");
  c.has("LSN 1과 8과 12는 pageLSN이 이미 같거나 커서, LSN 2는 A의 recLSN 9보다 앞이라서, LSN 3은 D가 DPT에 없어서 건너뛰고, LSN 9 하나만 다시 적용한다(A ← 12)", "본문 재실행");
  c.eq(BRR.steps.filter((s) => s.act === "undo").map((s) => s.lsn), [12, 9, 1], "취소 순서 12, 9, 1");
  c.eq(BRR.final, { A: 11, B: 20, C: 31, D: 41 }, "회복 결과"); c.has("A = 11, B = 20, C = 31, D = 41", "본문 결과");
  c.eq(BRR.final, oracle(B.acts, B.init, B.acts.length), "결과 = 커밋된 것만"); c.eq(F2.chain, [12, 9, 1], "T2 사슬");
  c.has("재실행은 1개, 건너뜀은 5개, CLR은 3개", "시뮬레이터 설명");
  c.eq(BRR.log.filter((r) => r.rec && r.type === "CLR").map((r) => r.lsn)[0], 13, "LSN 13 자리에 CLR");
  // 12번째 작업 뒤 장애
  const c12 = crashAt(BR, 12), r12 = ariesRecover(c12);
  c.eq([c12.log.length, c12.disk.C.val], [10, 30], "12번째 뒤: 로그 10까지, C = 30");
  c.ok(r12.steps.some((s) => s.act === "redo" && s.lsn === 8), "LSN 8을 다시 적용"); c.eq(r12.final, oracle(B.acts, B.init, 12), "12번째 뒤 회복");
  c.eq(B.acts[12], { a: "F", page: "C" }, "13번째 작업이 C 내보내기"); c.has("C를 내보내기 전(12번째 작업 뒤)", "본문");
  // 취소 도중 다시 장애
  const half = ariesRecover(BC, { stopAfterUndo: 2 }), again = ariesRecover(crashDuringRecovery(half));
  c.ok(half.crashed && half.clrs === 2, "CLR 2개 뒤 장애");
  c.eq(again.steps.filter((s) => s.phase === "undo" && s.act !== "start").map((s) => [s.act, s.lsn]), [["clr", 14], ["undo", 1]], "2차 취소: CLR 건너뛰고 LSN 1만");
  c.eq(again.final, BRR.final, "2차 회복 결과 같음"); c.eq(again.clrs, 1, "2차 CLR 1개");
  c.has("undoNext(LSN 1)로 건너뛰어 그것 하나만 되돌린다", "예측 3");
}
/* ---------- redoDecision ---------- */
{
  const d = (lsn, page, dpt, pl) => redoDecision({ lsn, page }, dpt, pl);
  c.eq([d(5, "P", {}, 0).rule, d(5, "P", { P: 7 }, 0).rule, d(5, "P", { P: 3 }, 5).rule, d(5, "P", { P: 3 }, 9).rule, d(5, "P", { P: 3 }, 4).rule, d(5, "P", { P: 5 }, 4).redo], [1, 2, 3, 3, 4, true], "redoDecision 손 예");
  // 퀴즈 2: DPT {P3: 40, P7: 55}, LSN 50, pageLSN 45
  c.ok(d(50, "P3", { P3: 40, P7: 55 }, 45).redo, "퀴즈 2: 재실행");
}
/* ---------- 무작위: 모든 장애 시점 ---------- */
{
  let n = 0, mid = 0, flushRuns = 0, redoStates = 0, aborted = 0, ckpts = 0;
  for (let seed = 1; seed <= 220; seed++) {
    const W = genWorkload(seed, { len: 18 + (seed % 12), pages: 3 + (seed % 3), pAbort: 0.25 }), R = walRun(W.acts, { init: W.init });
    aborted += W.acts.filter((a) => a.a === "A").length; ckpts += W.acts.filter((a) => a.a === "K").length;
    // 생성기가 페이지 잠금을 지키는가: 커밋 안 한 다른 트랜잭션이 고친 페이지를 고치지 않는다
    { const lock = {}; W.acts.forEach((a) => { if (a.a === "U") { c.ok(lock[a.page] == null || lock[a.page] === a.t, "엄격한 2PL"); lock[a.page] = a.t; } if (a.a === "C" || a.a === "A") Object.keys(lock).forEach((p) => { if (lock[p] === a.t) delete lock[p]; }); }); }
    for (let k = 0; k <= W.acts.length; k++) {
      const want = oracle(W.acts, W.init, k), cr = crashAt(R, k), rr = ariesRecover(cr);
      c.ok(same(rr.final, want), `seed ${seed} k ${k}: 회복 = 커밋된 것만`); n++;
      c.ok(same(committedOnly(cr.log, W.init), want), "committedOnly = 독립 기대값");
      // 재실행이 끝난 상태 = 디스크에 남은 로그를 그대로 되풀이한 상태(페이지마다 마지막 갱신·CLR의 새 값)
      const afterRedo = rr.steps.filter((s) => s.phase === "redo").pop(), rep = {};
      Object.keys(cr.disk).forEach((p) => { const last = cr.log.filter((r) => (r.type === "update" || r.type === "CLR") && r.page === p).pop(); rep[p] = last && last.lsn > cr.disk[p].lsn ? last.after : cr.disk[p].val; });
      if (afterRedo) { const now = {}; Object.keys(cr.disk).forEach((p) => { now[p] = afterRedo.buf[p] ? afterRedo.buf[p].val : cr.disk[p].val; }); c.ok(same(now, rep), `seed ${seed} k ${k}: 재실행 뒤 = 역사 되풀이`); redoStates++; }
      // 다시 회복해도 같다(멱등): 회복을 마친 버퍼를 잃고 다시
      c.ok(same(ariesRecover(crashDuringRecovery(rr)).final, want), "회복 두 번 = 한 번");
      // 취소 도중 모든 지점에서 다시 장애(회복 중 버퍼 일부를 디스크에 쓰기도 한다)
      for (let u = 0; u < rr.clrs; u++) {
        const h = ariesRecover(cr, { stopAfterUndo: u, flushSeed: seed * 100 + k * 7 + u + 1 }), h2 = ariesRecover(crashDuringRecovery(h), { flushSeed: seed + u + 3 });
        c.ok(same(h2.final, want), `seed ${seed} k ${k} u ${u}: 회복 중 장애`); mid++;
        if (u === 0) { const h3 = ariesRecover(crashDuringRecovery(ariesRecover(crashDuringRecovery(h), { stopAfterUndo: 0, flushSeed: 9 }))); c.ok(same(h3.final, want), "세 번 장애"); flushRuns++; }
      }
      // 취소는 패자마다 갱신 수만큼 CLR을 쓴다(이미 CLR로 되돌린 것은 빼고)
      const upd = cr.log.filter((r) => rr.losers.includes(r.t) && r.type === "update").length, clr = cr.log.filter((r) => rr.losers.includes(r.t) && r.type === "CLR").length;
      c.eq(rr.clrs, upd - clr, "CLR 수 = 패자의 남은 갱신 수");
    }
  }
  c.ok(n > 4000 && mid > 1000 && aborted > 50 && ckpts > 100 && redoStates > 1000, `무작위 검증 규모: 장애 ${n}, 회복 중 장애 ${mid}, 철회 ${aborted}, 체크포인트 ${ckpts}`);
}
/* ---------- 정책 표 ---------- */
{
  const S = policyStats(1, 30, 24), g = (st, fo) => S.find((o) => o.steal === st && o.force === fo);
  c.eq([g(false, true).redo, g(false, true).undo], [0, 0], "노스틸·포스: 둘 다 필요 없음");
  c.ok(g(false, false).undo === 0 && g(false, false).redo > 0, "노스틸·노포스: 리두만");
  c.ok(g(true, true).redo === 0 && g(true, true).undo > 0, "스틸·포스: 언두만");
  c.ok(g(true, false).redo > 0 && g(true, false).undo > 0, "스틸·노포스: 둘 다");
  S.forEach((o) => c.eq(o.ok, o.crashes, "정책마다 회복 100%"));
  c.ok(g(true, true).writes / g(true, true).commits > g(true, false).writes / g(true, false).commits, "포스가 커밋당 쓰기가 많다");
  c.ok(g(false, false).blocked > 0 && g(true, false).blocked === 0, "노스틸만 내보내기를 막는다");
  // needsAt 정의 검사: 둘 다 필요 없으면 디스크가 곧 커밋된 것만
  for (let seed = 1; seed <= 60; seed++) for (const [steal, force] of [[true, false], [false, true], [true, true], [false, false]]) {
    const W = genWorkload(seed, { len: 24 }), R = walRun(W.acts, { init: W.init, steal, force });
    for (let k = 0; k <= W.acts.length; k++) { const nd = needsAt(R, k), d = R.states[k].disk, dv = {}; Object.keys(d).forEach((p) => { dv[p] = d[p].val; }); if (!nd.redo && !nd.undo) c.ok(same(dv, oracle(W.acts, W.init, k)), "필요 없음 ⇒ 디스크 = 커밋된 것만"); if (!same(dv, oracle(W.acts, W.init, k))) c.ok(nd.redo || nd.undo, "디스크 ≠ 커밋된 것만 ⇒ 무엇인가 필요"); }
  }
  c.has("작업 사이의 모든 시점에서 장애를 낸다", "설명");
}
/* ---------- WAL 규칙 ---------- */
{
  const ok = walViolations(1, 40, {}), r1 = walViolations(1, 40, { wal: false }), r2 = walViolations(1, 40, { forceLog: false });
  c.eq([ok.lostCommit, ok.dirty], [0, 0], "두 규칙을 지키면 틀린 회복 0");
  c.ok(r1.dirty > 0 && r1.lostCommit === 0, "규칙 1을 어기면 커밋 안 한 값이 남는다");
  c.ok(r2.lostCommit > 0, "규칙 2를 어기면 커밋이 사라진다");
  c.ok(r1.example && r1.example.wrong.length > 0, "예시가 있다");
  c.has("두 규칙을 다 지키면 틀린 회복이 0번이다", "설명");
}
/* ---------- 그룹 커밋 ---------- */
{
  c.eq(1000 / 2, 500, "초당 500"); c.has("1,000 ÷ 2 = 500번", "본문");
  const md1 = (rate, S) => { const rho = rate * S / 1000; return S + rho * S / (2 * (1 - rho)); };
  c.near(md1(400, 2), 6, 1e-9, "이론 6 ms"); c.has("2 + 0.8 × 2 ÷ (2 × 0.2) = 6 ms", "식 본문");
  for (const [rate, S] of [[400, 2], [200, 2], [100, 5], [800, 1], [3000, 0.2]]) { const sim = groupCommit({ rate, fsync: S, n: 30000, group: false, seed: 3 }); c.ok(Math.abs(sim.mean - md1(rate, S)) / md1(rate, S) < 0.08, `M/D/1 일치 ${rate}/${S}: ${sim.mean.toFixed(2)} vs ${md1(rate, S).toFixed(2)}`); }
  for (const rate of [10, 100, 500, 1000, 5000, 10000]) for (const S of [0.1, 1, 2, 10]) {
    const g = groupCommit({ rate, fsync: S, n: 2000, group: true }), o = groupCommit({ rate, fsync: S, n: 2000, group: false });
    c.ok(g.p99 <= 2 * S + 1e-9 && g.mean >= S - 1e-9, `그룹 지연 S ~ 2S (${rate}, ${S})`); c.ok(g.mean <= o.mean + 1e-9, "그룹 ≤ 하나씩");
    c.ok([g.mean, g.p99, g.batch, o.mean, o.p99].every(Number.isFinite), "유한");
  }
  const one = groupCommit({ rate: 1000, fsync: 2, n: 2000, group: false }), grp = groupCommit({ rate: 1000, fsync: 2, n: 2000, group: true });
  c.ok(one.mean > 100, "예측: 1,000건이면 하나씩은 포화"); c.ok(grp.mean > 2.5 && grp.mean < 3.5 && grp.mean < 4, "예측: 그룹 약 3 ms"); c.ok(grp.batch > 2 && grp.batch < 3, "fsync 한 번에 두 건 남짓");
  c.eq([F3.g.syncs, F3.one.syncs], [5, 8], "그림 18-3: 5번 vs 8번"); c.has("5번에 끝낸다", "본문"); c.has("fsync 8번", "본문");
  c.eq(1000 / 5, 200, "퀴즈 5: 200");
}
/* ---------- 체크포인트 간격 ---------- */
{
  const IV = [5, 10, 20, 30, 60, 120, 300, 600];
  const z = IV.map((interval) => ckptSim({ interval, flush: 0 }).redo);
  c.ok(z.every((v) => v === z[0]), "백그라운드 쓰기 0이면 간격과 무관");
  for (const f of [5, 20, 100]) {
    const r = IV.map((interval) => ckptSim({ interval, flush: f }));
    r.forEach((o, i) => { c.ok(o.redo >= o.analysis && Number.isFinite(o.redo), "재실행 ≥ 분석"); if (i) c.ok(o.redo >= r[i - 1].redo * 0.97, "간격이 길수록 재실행 구간이 길다"); });
    r.forEach((o, i) => { const want = 100 * IV[i] / 2; c.ok(Math.abs(o.analysis - want) <= Math.max(60, want * 0.25), `분석 구간 ≈ 갱신률 × 간격 ÷ 2 (${IV[i]}: ${o.analysis.toFixed(0)})`); });
  }
  c.ok(ckptSim({ interval: 60, flush: 100 }).redo < ckptSim({ interval: 60, flush: 5 }).redo, "쓰기를 늘리면 재실행 구간이 준다");
}
/* ---------- 직접 해보기 ---------- */
{
  let tot = 0;
  for (let s = 1; s <= 80; s++) {
    const q = redoProblem(s); if (!q) continue;
    const rr = ariesRecover(q.cr), engine = rr.steps.filter((x) => x.phase === "redo" && x.act !== "start").map((x) => [x.lsn, x.act === "redo"]);
    const pl = {}; Object.keys(q.cr.disk).forEach((p) => { pl[p] = q.cr.disk[p].lsn; });
    const mine = q.cands.map((l) => { const r = q.log[l - 1], d = redoDecision(r, q.dpt, pl[r.page]); if (d.redo) pl[r.page] = r.lsn; return [l, d.redo]; });
    c.eq(mine, engine, `redoProblem ${s}: 판정 = 실행기`);
    c.ok(q.cands.length >= 4 && mine.some(([, x]) => x) && mine.some(([, x]) => !x), "문제에 재실행과 건너뜀이 섞인다");
    tot++;
  }
  c.ok(tot >= 70, "문제 생성");
}
c.done();
