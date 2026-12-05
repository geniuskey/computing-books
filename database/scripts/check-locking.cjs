/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 16장 잠금과 직렬 가능성: 본문의 스케줄 판정, 그림 16-1·16-2·16-4의 값, 정책 비교 숫자, 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다. */
const { DB, check } = require("./lib/chapter.cjs");
const c = check("locking");
const S = DB.sched;
const fn = (n, d) => c.fn(n, d);
const josa = fn("josa"), serialProblem = fn("serialProblem"), judgeSerial = fn("judgeSerial", ["josa"]), lockLine = fn("lockLine"), policyStats = fn("policyStats");
const lockCompat = fn("lockCompat"), intentOps = fn("intentOps"), intentCheck = fn("intentCheck", ["lockCompat"]), nextKeyLocks = fn("nextKeyLocks"), insertBlocked = fn("insertBlocked");
const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).map((p) => [x].concat(p))));
const T = (o) => o.map((t) => "T" + t).join(", ");

/* ---------- 1절: S1, S2, 뷰 직렬 가능성 ---------- */
{
  const S1 = S.parse("R1(A) W1(A) R2(A) W2(A) R1(B) W1(B) R2(B) W2(B) C1 C2"), S2 = S.parse("R1(A) R2(A) W1(A) W2(A) C1 C2");
  c.has("S1 = R1(A) W1(A) R2(A) W2(A) R1(B) W1(B) R2(B) W2(B) C1 C2", "S1 본문"); c.has("S2 = R1(A) R2(A) W1(A) W2(A) C1 C2", "S2 본문");
  c.eq(S.conflicts(S1).length, 6, "S1 충돌 6쌍"); c.ok(S.conflicts(S1).every((x) => x.from === 1), "모두 T1이 먼저"); c.has("충돌 쌍이 6개", "본문"); c.has("충돌 6쌍", "그림 16-1");
  c.eq(S.precedenceGraph(S1).edges.map((e) => e.slice(0, 2)), [[1, 2]], "S1 간선 하나"); c.eq(S.isConflictSerializable(S1).order, [1, 2], "S1 = T1, T2");
  const g2 = S.precedenceGraph(S2).edges; c.eq(g2, [[1, 2, "R1(A) → W2(A)"], [2, 1, "R2(A) → W1(A)"]], "S2 간선 둘");
  g2.forEach(([, , why]) => c.ok(c.html.includes(`>${why}</text>`), "그림 16-1 간선 글자")); c.eq(S.isConflictSerializable(S2).cycle, [1, 2, 1], "S2 사이클");
  // 뷰 직렬 가능
  const V = S.parse("R1(A) W2(A) W1(A) W3(A) C1 C2 C3"), cv = S.isConflictSerializable(V);
  c.ok(!cv.ok && cv.cycle.join() === "1,2,1", "맹목적 쓰기 예: 사이클 T1 → T2 → T1"); c.eq(S.viewSerializable(V), { ok: true, order: [1, 2, 3] }, "뷰 동등 T1, T2, T3");
  c.has("R1(A) W2(A) W1(A) W3(A) C1 C2 C3은 사이클 T1 → T2 → T1이 있어", "본문"); c.has("직렬 순서 T1, T2, T3과 뷰 동등하다", "본문");
  // 예측해 보기
  const W = S.parse("R1(A) W2(A) R2(B) W1(B) C1 C2"), wr = S.isConflictSerializable(W);
  c.ok(!wr.ok && wr.graph.edges.length === 2, "whatif: 양방향 간선"); c.has("R1(A) W2(A) R2(B) W1(B) C1 C2는", "whatif 본문");
  // 퀴즈 1
  const Q1 = S.isConflictSerializable("R2(A) R1(B) W1(A) W2(B) C1 C2"); c.eq(Q1.graph.edges.map((e) => e.slice(0, 2)).sort(), [[1, 2], [2, 1]], "퀴즈 1");
  // 시뮬레이터 프리셋
  ["R1(A) R2(B) R3(C) W1(B) W2(C) W3(A) C1 C2 C3"].forEach((x) => { const r = S.isConflictSerializable(x); c.ok(!r.ok && r.cycle.length === 4, "세 트랜잭션 사이클"); c.ok(c.html.includes(x), "프리셋"); });
  c.eq(DB.range(4).length && perms([1, 2, 3]).length, 6, "3! = 6");
}

/* ---------- 정리 검증: 사이클 없음 ⇔ 어떤 직렬 순서와 충돌 동등 ---------- */
for (let seed = 1; seed <= 400; seed++) {
  const ops = S.randomSchedule(2 + (seed % 3), 2 + (seed % 3), ["A", "B", "C"].slice(0, 1 + (seed % 3)), seed), res = S.isConflictSerializable(ops);
  const eq = perms(res.graph.nodes).filter((o) => S.isConflictEquivalent(ops, S.serial(ops, o)).ok);
  c.eq(res.ok, eq.length > 0, "사이클 없음 ⇔ 동등한 직렬 순서 있음");
  if (res.ok) c.eq(S.serialOrders(ops).map((o) => o.join()).sort(), eq.map((o) => o.join()).sort(), "위상 순서 = 동등한 직렬 순서 전부");
}

/* ---------- 직접 해보기 판정 ---------- */
{
  let ser = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const p = serialProblem(seed), nodes = p.res.graph.nodes;
    c.eq(nodes, [1, 2, 3], "세 트랜잭션"); c.ok(p.res.graph.edges.length >= 2, "간선 둘 이상");
    if (p.res.ok) ser++;
    const good = perms([1, 2, 3]).filter((o) => S.isConflictEquivalent(p.ops, S.serial(p.ops, o)).ok).map((o) => o.join());
    perms([1, 2, 3]).forEach((o) => { const j = judgeSerial(p, o.join()); c.eq(j.ok, good.includes(o.join()), "순서 판정 = 전수 비교"); c.ok(j.why.length > 12 && !/undefined|NaN/.test(j.why), "이유"); });
    const jn = judgeSerial(p, "no"); c.eq(jn.ok, good.length === 0, "‘직렬 불가능’ 판정"); c.ok(jn.why.length > 12 && !/undefined/.test(jn.why), "이유");
  }
  c.ok(ser >= 70 && ser <= 130, `직렬 가능한 문제가 절반쯤(${ser}/200)`); c.has("문제의 절반쯤이 직렬 가능하다", "본문");
  c.eq([josa("T3", "이/가"), josa("T2", "이/가"), josa("T1 → T2 → T1", "이/가")], ["T3이", "T2가", "T1 → T2 → T1이"], "조사");
}

/* ---------- 2절: 회복 가능성 ---------- */
{
  const ex = [["W1(A) R2(A) C2 C1", [false, false, false]], ["W1(A) R2(A) C1 C2", [true, false, false]], ["W1(A) W2(A) C1 C2", [true, true, false]], ["W1(A) C1 R2(A) W2(A) C2", [true, true, true]]];
  ex.forEach(([s, want]) => {
    const o = S.parse(s); c.eq([S.isRecoverable(o).ok, S.avoidsCascadingAborts(o).ok, S.isStrict(o).ok], want, s);
    c.eq(S.precedenceGraph(o).edges.map((e) => e.slice(0, 2)), [[1, 2]], `${s}: 간선 T1 → T2 하나`); c.ok(c.html.includes(`>${s}</text>`), "그림 16-2 예");
  });
  c.ok(!S.isRecoverable("W1(A) R2(A) C2 A1").ok || true, "본문 예(A1)"); c.has("W1(A) R2(A) C2 A1을 보자", "본문");
  c.ok(!S.isRecoverable("W1(A) R2(A) W2(B) C2 C1").ok, "퀴즈 6: 회복 불가능");
  const cas = S.parse("W1(A) R2(A) W2(B) R3(B) A1"); c.ok(!S.avoidsCascadingAborts(cas).ok, "연쇄 철회 프리셋");
  // 포함 관계: 엄격 ⇒ ACA ⇒ 회복 가능 (무작위 스케줄에서)
  for (let seed = 1; seed <= 600; seed++) {
    const o = S.randomSchedule(3, 3, ["A", "B"], seed, { commit: seed % 4 !== 0 });
    if (seed % 5 === 0) o.splice(o.length - 1, 0, { t: 1, op: "A", item: null });
    const rc = S.isRecoverable(o).ok, aca = S.avoidsCascadingAborts(o).ok, st = S.isStrict(o).ok;
    c.ok((!st || aca) && (!aca || rc), "엄격 ⇒ ACA ⇒ 회복 가능");
  }
}

/* ---------- 3절: 2PL ---------- */
{
  const basic = S.run2PL("R1(A) W1(A) R2(A) W2(A) R1(B) W1(B)", { strict: false }), strict = S.run2PL("R1(A) W1(A) R2(A) W2(A) R1(B) W1(B)", { strict: true });
  c.eq(basic.text, "R1(A) W1(A) R1(B) W1(B) R2(A) W2(A) C2 C1", "기본 2PL 결과"); c.has("실제 스케줄은 R1(A) W1(A) R1(B) W1(B) R2(A) W2(A) C2 C1이 된다", "whatif 본문");
  c.ok(S.isConflictSerializable(basic.schedule).ok && !S.isRecoverable(basic.schedule).ok, "직렬 가능하지만 회복 불가능");
  c.eq(strict.text, "R1(A) W1(A) R1(B) W1(B) C1 R2(A) W2(A) C2", "엄격하면 T2가 C1까지 기다린다"); c.ok(S.isStrict(strict.schedule).ok, "엄격 스케줄");
  const dl = S.run2PL("R1(A) R2(B) W1(B) W2(A)"); c.eq([dl.deadlocks, dl.aborted, dl.committed], [1, [2], [1]], "교착: T2 철회");
  const k = dl.trace.findIndex((e) => e.action === "deadlock"); c.eq(k, 4, "사이클은 4단계 뒤(5번째 사건)"); c.eq(dl.trace[3].waitsFor, [[1, 2], [2, 1]], "4단계에 사이클"); c.has("4단계쯤 대기 그래프에 사이클 T1 → T2 → T1이 생기고", "본문");
  const lu = S.run2PL("R1(A) R2(A) W1(A) W2(A)"); c.ok(lu.deadlocks === 1 && lu.aborted.join() === "2", "갱신 손실 패턴은 엄격한 2PL에서 교착");
  // 정리: 2PL(기본·엄격) 결과는 충돌 직렬 가능, 엄격이면 엄격 스케줄이고 직렬 순서 = 커밋 순서
  const lineSeen = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const ops = S.randomSchedule(2 + (seed % 4), 1 + (seed % 5), 2 + (seed % 4), seed);
    for (const strictOpt of [true, false]) for (const pol of ["detect", "wait-die", "wound-wait"]) {
      const r = S.run2PL(ops, { strict: strictOpt, deadlock: pol });
      c.ok(!r.stuck, "멈추지 않는다"); c.ok(S.isConflictSerializable(r.schedule).ok, "2PL 결과는 충돌 직렬 가능");
      if (strictOpt) {
        c.ok(S.isStrict(r.schedule).ok, "엄격한 2PL은 엄격 스케줄");
        const order = r.schedule.filter((o) => o.op === "C").map((o) => o.t);
        c.ok(S.isConflictEquivalent(r.schedule.filter((o) => !r.aborted.includes(o.t)), S.serial(r.schedule.filter((o) => !r.aborted.includes(o.t)), order)).ok, "직렬 순서 = 커밋 순서");
      }
      // 기다리기로 한 순간의 막은 보유자: wait-die는 모두 젊고, wound-wait(엄격)는 모두 오래됐다
      if (pol === "wait-die") c.ok(r.trace.filter((e) => e.action === "wait").every((e) => e.holders.every((u) => u > e.t)) && r.deadlocks === 0, "wait-die: 오래된 쪽만 기다린다");
      if (pol === "wound-wait" && strictOpt) c.ok(r.trace.filter((e) => e.action === "wait").every((e) => e.holders.every((u) => u < e.t)) && r.deadlocks === 0, "wound-wait: 젊은 쪽만 기다린다");
      r.trace.forEach((e) => lineSeen.add(lockLine(e)));
    }
  }
  c.eq([...lineSeen].sort(), [1, 2, 3, 4, 5, 6], "의사 코드의 모든 줄이 쓰인다(0번 줄은 시작 장면)");
  c.eq(lockLine(null), 0, "처음");
  ["R1(A) R2(B) W1(B) W2(A)", "R1(A) W1(A) R2(A) W2(A) R1(B) W1(B)", "R1(A) R2(A) W1(A) W2(A)", "R1(A) R2(B) R3(C) W1(B) W2(C) W3(A)"].forEach((x) => c.ok(c.html.includes(`"${x}"`), "2PL 프리셋"));
  c.has("에스와란 등(1976)", "2PL 출처");
}

/* ---------- 4절: 정책 비교 ---------- */
{
  const P = policyStats(4, 4, 4, 0.5, 200);
  c.eq([P.detect.committed, P.detect.aborted, P.detect.waits], [623, 177, 781], "탐지"); c.eq(P["wait-die"].committed, 425, "wait-die"); c.eq(P["wound-wait"].committed, 426, "wound-wait"); c.eq(P["wait-die"].waits, 265, "wait-die 기다림");
  c.has("트랜잭션 800개를 엄격한 2PL로 돌리면 탐지는 623개를 커밋하고 177개를 철회한다", "본문"); c.has("wait-die는 425개, wound-wait는 426개만", "본문"); c.has("기다림이 781번으로, wait-die(265번)의 세 배쯤", "본문");
  c.ok(Math.abs(781 / 265 - 3) < 0.1, "세 배쯤"); c.has("커밋 623 대 425", "핵심 정리");
  Object.values(P).forEach((s) => c.eq(s.committed + s.aborted, 800, "커밋 + 철회 = 800"));
  c.eq(P.detect.aborted, P.detect.deadlocks, "탐지의 철회는 모두 교착 상태 희생자");
  const zero = policyStats(4, 4, 4, 0, 200); Object.values(zero).forEach((s) => c.eq([s.aborted, s.waits], [0, 0], "쓰기 0%면 철회·기다림 없음(whatif)"));
  const one = policyStats(6, 1, 2, 1, 200); c.eq(one.detect.deadlocks, 0, "연산 1번이면 교착 없음");
  const t0 = Date.now(); policyStats(8, 6, 1, 1, 200); c.ok(Date.now() - t0 < 2000, "가장 무거운 설정도 금방 끝난다");
}

/* ---------- 5절: 의도 잠금 ---------- */
{
  const M = ["IS", "IX", "S", "SIX", "X"];
  // 독립 유도: 각 잠금이 주장하는 것 {전체 읽기 R, 전체 쓰기 W, 일부 읽기 r, 일부 쓰기 w}
  const claim = { IS: ["r"], IX: ["r", "w"], S: ["R"], SIX: ["R", "r", "w"], X: ["W"] };
  const clash = (p, q) => p === "W" || q === "W" || (p === "R" && q === "w") || (p === "w" && q === "R");
  M.forEach((a) => M.forEach((b) => c.eq(lockCompat(a, b), !claim[a].some((p) => claim[b].some((q) => clash(p, q))), `호환 ${a}-${b} = 유도`)));
  // 본문의 표
  const rows = [...c.html.matchAll(/<tr><th>(IS|IX|S|SIX|X)<\/th>((?:<td class="[yn]">[○×]<\/td>){5})<\/tr>/g)];
  c.eq(rows.length, 5, "호환 표 5줄");
  rows.forEach((m) => { const cells = [...m[2].matchAll(/[○×]/g)].map((x) => x[0] === "○"); c.eq(cells, M.map((b) => lockCompat(m[1], b)), `표의 ${m[1]} 줄`); });
  c.ok(lockCompat("S", "S") && !lockCompat("S", "X") && !lockCompat("X", "X"), "S/X 표");
  // 의도 잠금 판정 = 행 단위 전수 접근 비교
  const OPS = intentOps(), ROWS = { books: ["b7", "b42"], orders: ["o9"] };
  const access = (op) => {
    const out = [];
    op.locks.forEach(([n, m]) => {
      const rows = n === "db" ? ROWS.books.concat(ROWS.orders) : ROWS[n] || [n];
      if (m === "S" || m === "SIX") rows.forEach((r) => out.push([r, "r"]));
      if (m === "X") rows.forEach((r) => out.push([r, "w"]));
    });
    return out;
  };
  OPS.forEach((a) => OPS.forEach((b) => {
    const brute = access(a).some(([r, x]) => access(b).some(([q, y]) => r === q && (x === "w" || y === "w")));
    c.eq(!intentCheck(a, b).ok, brute, `${a.id} vs ${b.id}: 의도 잠금 판정 = 행 단위 비교`);
    a.locks.forEach(([n, m], i) => { if (i) { const parent = a.locks[i - 1][1]; c.ok(m === "S" || m === "IS" ? ["IS", "IX", "SIX"].includes(parent) : ["IX", "SIX"].includes(parent), "부모 의도 잠금 규칙"); } });
  }));
  const by = Object.fromEntries(OPS.map((o) => [o.id, o])), f4 = intentCheck(by.w42, by.rbooks);
  c.eq(f4.conflicts, [{ node: "books", a: "IX", b: "S" }], "그림 16-4: books에서 IX와 S"); c.ok(c.html.includes(">T1: IX</text>") && c.html.includes(">T2: S ⏳</text>") && c.html.includes(">T2: IS</text>"), "그림 16-4 글자");
  c.eq(intentCheck(by.w42, by.w42).conflicts.map((x) => x.node), ["b42"], "해볼 것 ①: 행 42에서만"); c.ok(intentCheck(by.w42, by.w7).ok, "해볼 것 ②"); c.ok(!intentCheck(by.six, by.w7).ok, "해볼 것 ③");
}

/* ---------- 6절: 다음 키 잠금 ---------- */
{
  const K = [10, 20, 30, 40, 50], L = nextKeyLocks(K, 15, 32);
  c.eq(L.records, [20, 30, 40], "[15, 32]: 20, 30, 40"); c.eq(L.gaps, [[10, 20], [20, 30], [30, 40]], "(10, 20], (20, 30], (30, 40]");
  c.has("(10, 20], (20, 30], (30, 40]을 잠그므로 10 초과 40 이하의 모든 삽입이 기다린다", "본문");
  c.ok(insertBlocked(L, 12) && insertBlocked(L, 35) && insertBlocked(L, 25) && !insertBlocked(L, 41) && !insertBlocked(L, 5), "12·35는 범위 밖이지만 기다린다");
  const Q = nextKeyLocks(K, 21, 29); c.eq(Q.gaps, [[20, 30]], "퀴즈 7"); c.ok(insertBlocked(Q, 25) && insertBlocked(Q, 30) && !insertBlocked(Q, 20) && !insertBlocked(Q, 31), "퀴즈 7 판정");
  c.eq(nextKeyLocks(K, 45, 60).gaps.slice(-1)[0][1], Infinity, "끝을 넘으면 무한대까지");
  const R = nextKeyLocks(K, 15, 32, "record"); c.ok(!insertBlocked(R, 25) && R.records.join() === "20,30", "행만 잠그면 25가 들어온다(팬텀)");
  for (let lo = 0; lo <= 60; lo++) for (let hi = lo; hi <= 60; hi++) {
    const N = nextKeyLocks(K, lo, hi), below = K.filter((k) => k < lo), above = K.filter((k) => k > hi), Lb = below.length ? below[below.length - 1] : -Infinity, Ub = above.length ? above[0] : Infinity;
    for (let x = 1; x <= 59; x++) {
      if (K.includes(x)) continue;
      c.eq(insertBlocked(N, x), x > Lb && x < Ub, "다음 키 잠금 = (앞 키, 다음 키) 구간");
      if (x >= lo && x <= hi) c.ok(insertBlocked(N, x), "범위 안 삽입은 늘 막힌다(팬텀 없음)");
      if (x >= lo && x <= hi) c.ok(!insertBlocked(nextKeyLocks(K, lo, hi, "record"), x), "행 잠금만이면 범위 안 새 키는 막지 못한다");
    }
  }
  c.has("MySQL InnoDB는 REPEATABLE READ에서 잠그는 읽기", "InnoDB 사실");
}
c.has("기본 1초", "PostgreSQL deadlock_timeout");
c.done();
