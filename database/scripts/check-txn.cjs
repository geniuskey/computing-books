/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 15장 트랜잭션과 격리 수준: 본문 숫자, 그림 15-3, 장 안의 계산 함수(격리 수준 모형, 직접 해보기 판정 포함)를 다시 확인한다. */
const { DB, check } = require("./lib/chapter.cjs");
const c = check("txn");
const fn = (n, d) => c.fn(n, d);
const ISO = ["isoOpText", "isoAnomalies"];
const josa = fn("josa"), splitSql = fn("splitSql"), runTransfer = fn("runTransfer", ["splitSql"]);
const isoScenarios = fn("isoScenarios"), isoRun = fn("isoRun", ISO), interleavings = fn("interleavings");
const isoSerialMatch = fn("isoSerialMatch", ["isoRun", ...ISO]), isoMatrix = fn("isoMatrix", ["isoScenarios", "isoRun", "interleavings", ...ISO]);
const anomPool = fn("anomPool"), anomProblem = fn("anomProblem", ["anomPool", "interleavings", "isoRun", ...ISO]), judgeAnom = fn("judgeAnom", ["josa"]);
const tputSim = fn("tputSim"), fixSim = fn("fixSim");
const won = (v) => v.toLocaleString("en-US");
const S = isoScenarios(), LVS = ["RU", "RC", "RR", "SER"];

/* ---------- 계좌 예제: DB.sql로 다시 돌린다 ---------- */
{
  const db = DB.sample("bank"), rows = DB.sql("SELECT owner, balance FROM accounts ORDER BY account_id", db).rows;
  c.eq(rows, [["김하늘", 100000], ["이도윤", 50000], ["박서연", 0], ["최민준", 250000]], "계좌 네 개");
  c.has("김하늘 100,000원, 이도윤 50,000원, 박서연 0원, 최민준 250,000원", "잔액 본문");
  c.eq(DB.sql("SELECT SUM(balance) FROM accounts", db).rows[0][0], 400000, "합계 400,000"); c.has("합계는 400,000원이다", "합계 본문");
  c.has("CHECK (balance >= 0)", "CHECK 본문");
}
const T1 = "BEGIN;\nUPDATE accounts SET balance = balance - 30000 WHERE account_id = 1;\nUPDATE accounts SET balance = balance + 30000 WHERE account_id = 3;\nCOMMIT;";
const T2 = "UPDATE accounts SET balance = balance - 30000 WHERE account_id = 1;\nUPDATE accounts SET balance = balance + 30000 WHERE account_id = 3;";
const T3 = "BEGIN;\nUPDATE accounts SET balance = balance + 120000 WHERE account_id = 3;\nUPDATE accounts SET balance = balance - 120000 WHERE account_id = 1;\nCOMMIT;";
const T4 = "UPDATE accounts SET balance = balance + 120000 WHERE account_id = 3;\nUPDATE accounts SET balance = balance - 120000 WHERE account_id = 1;";
c.ok([T1, T2, T3, T4].every((t) => c.html.includes(JSON.stringify(t))), "시뮬레이터 예제 SQL 네 개");
{
  const ok = runTransfer(T1, null); c.eq(ok.after, [70000, 50000, 30000, 250000], "정상 이체"); c.eq(ok.totalAfter, 400000, "정상 이체 합계");
  for (let k = 0; k <= 3; k++) { const r = runTransfer(T1, k); c.eq(r.after, [100000, 50000, 0, 250000], `트랜잭션 이체 ${k}번째 뒤 장애`); c.eq(r.rolledBack, k >= 1, "열린 트랜잭션 취소"); }
  const no = runTransfer(T2, 1); c.eq(no.after, [70000, 50000, 0, 250000], "자동 커밋 장애"); c.eq(no.totalAfter, 370000, "370,000");
  c.has("김하늘 70,000원, 박서연 0원을 남긴다", "본문"); c.has("400,000원에서 370,000원으로", "본문");
  const ov = runTransfer(T3, null); c.eq(ov.steps.map((s) => s.ok), [true, true, false, true], "잔액 부족: 둘째 UPDATE 실패"); c.ok(/CHECK/.test(ov.steps[2].msg), "CHECK 위반 메시지");
  c.ok(/ROLLBACK/.test(ov.steps[3].msg), "실패한 트랜잭션의 COMMIT은 ROLLBACK"); c.eq(ov.totalAfter, 400000, "잔액 부족 트랜잭션 합계");
  const ov2 = runTransfer(T4, null); c.eq(ov2.after, [100000, 50000, 120000, 250000], "잔액 부족 자동 커밋"); c.eq(ov2.totalAfter, 520000, "520,000"); c.has("합계는 520,000원이 된다", "본문");
  c.eq(100000 - 120000, -20000, "−20,000"); c.has("−20,000원", "본문");
  const db = DB.sample("bank"); DB.sql("BEGIN; UPDATE accounts SET balance = balance - 120000 WHERE account_id = 1", db);
  c.ok(/ROLLBACK 전까지/.test(DB.sql("SELECT 1", db).error), "엔진도 실패한 트랜잭션은 ROLLBACK 전까지 막는다");
  // 입력 가장자리
  c.eq(runTransfer("", null).n, 0, "빈 입력"); const bad = runTransfer("UPDAT accounts SET x = 1", null); c.ok(!bad.steps[0].ok && bad.totalAfter === 400000, "틀린 SQL");
  c.eq(splitSql("SELECT ';'; SELECT 2;;"), ["SELECT ';'", "SELECT 2"], "따옴표 안의 ; 는 나누지 않는다");
  c.eq(runTransfer(T2, 0).totalAfter, 400000, "첫 문장 전 장애");
  c.has("30,000원", "이체 금액"); c.has("120,000원", "부족 금액");
}

/* ---------- 처리량 모형 ---------- */
{
  const r1 = tputSim(8, 1, 0.1, 0.1, 3), r2 = tputSim(8, 2, 0.1, 0.1, 3), h1 = tputSim(8, 1, 0.1, 10, 3), h8 = tputSim(8, 8, 0.1, 10, 3);
  c.near(r1.throughput, 2000, 1e-6, "SSD 하나씩 2,000건/초"); c.has("트랜잭션 하나가 0.5 ms이고, 하나씩 실행하면 초당 2,000건", "본문");
  c.near(r2.throughput, 1e4 / 3, 1e-6, "SSD 끼워 넣기 3,333건/초"); c.has("초당 3,333건", "본문"); c.has("CPU 시간 0.3 ms", "본문");
  c.near(tputSim(8, 8, 0.1, 0.1, 3).throughput, 1e4 / 3, 1e-6, "k가 커도 CPU 한계");
  c.near(h1.end / 8, 20.3, 1e-9, "HDD 트랜잭션 하나 20.3 ms"); c.has("20.3 ms라 초당 49건", "본문"); c.eq(Math.floor(h1.throughput), 49, "49건");
  c.eq(Math.round(h1.util * 100), 1, "CPU 1%"); c.has("CPU는 1%만 일한다", "본문");
  c.eq(Math.round(h8.throughput), 381, "8개면 381건"); c.has("초당 381건이 된다", "본문");
  // 불변식: CPU 구간은 겹치지 않고, 동시에 활동하는 트랜잭션은 k개 이하, k = 1이면 닫힌 식
  const rng = DB.rng(5);
  for (let it = 0; it < 120; it++) {
    const n = 1 + rng.int(8), k = 1 + rng.int(8), cpu = 0.05 * (1 + rng.int(20)), io = [0.1, 10, 0.5][rng.int(3)], B = 1 + rng.int(4), r = tputSim(n, k, cpu, io, B);
    const cs = r.segs.filter((s) => s.kind === "cpu").sort((a, b) => a.a - b.a);
    c.ok(cs.every((s, i) => i === 0 || s.a >= cs[i - 1].b - 1e-9), "CPU 하나");
    c.eq(cs.length, n * B, "CPU 구간 수");
    const first = (i) => Math.min(...r.segs.filter((s) => s.i === i).map((s) => s.a));
    c.ok(DB.range(n).every((i) => DB.range(n).filter((j) => first(j) <= first(i) + 1e-9 && r.fin[j] > first(i) + 1e-9).length <= k), "동시에 k개 이하");
    c.ok(r.end >= n * B * cpu - 1e-9 && r.end >= B * cpu + (B - 1) * io - 1e-9, "하한");
    if (k === 1) c.near(r.end, n * (B * cpu + (B - 1) * io), 1e-9, "하나씩이면 n(Bc + (B−1)d)");
  }
}

/* ---------- 그림 15-3: 모형으로 다시 그린다 ---------- */
{
  const keys = ["lost", "dirty", "nonrep", "phantom"];
  const notes = { lost: (r) => `최종 A = ${r.store.A} (직렬이면 7)`, dirty: (r) => `T2는 없던 값 15를 읽었다 · 철회 뒤 A = ${r.store.A}`, nonrep: () => "T1이 같은 A를 읽어 10, 9", phantom: () => "T1이 같은 조건으로 세어 2행, 3행" };
  let s = "";
  keys.forEach((k, idx) => {
    const r = isoRun(S[k], S[k].order, "NONE"), x0 = (idx % 2) * 400 + 10, y0 = Math.floor(idx / 2) * 215 + 8;
    s += `<rect x="${x0}" y="${y0}" width="380" height="200" rx="10" class="f-elev s-line"/>`;
    s += `<text x="${x0 + 14}" y="${y0 + 24}" class="t" style="font-weight:700">${idx + 1}. ${S[k].name}</text>`;
    s += `<text x="${x0 + 120}" y="${y0 + 48}" text-anchor="middle" class="t" style="font-weight:700;fill:var(--c1)">T1</text><text x="${x0 + 280}" y="${y0 + 48}" text-anchor="middle" class="t" style="font-weight:700;fill:var(--c2)">T2</text>`;
    s += `<line x1="${x0 + 200}" y1="${y0 + 36}" x2="${x0 + 200}" y2="${y0 + 172}" class="s-line" stroke-dasharray="3 3"/>`;
    r.hist.forEach((e, i) => {
      const y = y0 + 68 + i * 17, cx = e.t === 1 ? x0 + 120 : x0 + 280, v = e.op === "R" || e.op === "Q" ? ` → ${e.val}` : e.op === "I" ? " (3행째)" : "";
      s += `<text x="${cx}" y="${y}" text-anchor="middle" class="t-mono" style="font-size:12px">${e.text}${v}</text>`;
    });
    s += `<text x="${x0 + 14}" y="${y0 + 190}" class="t-acc" style="font-size:12.5px;font-weight:700">${notes[k](r)}</text>`;
    c.ok(r.anomalies[k].length > 0 && Object.keys(r.anomalies).filter((x) => r.anomalies[x].length).length === 1, `그림의 ${k} 예는 그 현상 하나만`);
  });
  c.ok(c.html.includes(s), "그림 15-3 SVG = 모형 결과");
  c.has("그림 15-3.", "그림 번호");
}

/* ---------- 본문의 이상 현상 숫자 ---------- */
{
  const L = isoRun(S.lost, S.lost.order, "NONE");
  c.eq(L.store.A, 8, "갱신 손실 최종 8"); c.has("7이어야 하는데 최종 값은 8이다", "본문");
  [[1, 1, 1, 2, 2, 2], [2, 2, 2, 1, 1, 1]].forEach((o) => c.eq(isoRun(S.lost, o, "NONE").store.A, 7, "직렬이면 7"));
  c.has("T1 다음 T2면 7, T2 다음 T1이어도 7이다", "본문");
  const D = isoRun(S.dirty, S.dirty.order, "NONE"); c.eq(D.hist[1].val, 15, "더티 읽기 15"); c.eq(D.store.A, 10, "철회 뒤 10"); c.has("재고를 읽어 15를 보았다", "본문");
  const N = isoRun(S.nonrep, S.nonrep.order, "NONE"); c.eq(N.anomalies.nonrep[0].v1 + "," + N.anomalies.nonrep[0].v2, "10,9", "10과 9"); c.has("10과 9를 본다", "본문");
  const P = isoRun(S.phantom, S.phantom.order, "NONE"); c.eq(P.anomalies.phantom[0].v1 + "," + P.anomalies.phantom[0].v2, "2,3", "2행, 3행"); c.has("세어 2행을 얻고", "본문"); c.has("3행이 나온다", "본문");
  // 예측해 보기: R1 W1 R2 W2 C1 C2
  const W = isoRun(S.lost, [1, 1, 2, 2, 1, 2], "NONE"); c.eq(W.store.A, 7, "whatif 7"); c.ok(W.anomalies.dirty.length > 0 && !W.anomalies.lost.length, "whatif: 손실은 없고 더티 읽기"); c.has("9 − 2 = 7", "whatif 본문");
  c.ok(isoSerialMatch(S.lost, W).ok && isoSerialMatch(S.lost, W).order.join() === "1,2", "T1 먼저 직렬과 같다");
  // RC에서 갱신 손실, RR에서 교착
  const rc = isoRun(S.lost, S.lost.order, "RC"), rr = isoRun(S.lost, S.lost.order, "RR");
  c.eq(rc.store.A, 8, "RC 갱신 손실 8"); c.ok(rc.waits === 1 && rc.anomalies.lost.length > 0, "RC: W2 대기 후 손실");
  c.ok(rr.deadlocks === 1 && rr.aborted.join() === "2" && rr.store.A === 9 && !rr.anomalies.lost.length, "RR: 교착, T2 철회");
  c.has("자기가 읽은 10에서 2를 빼 8을 쓴다", "본문");
  // 퀴즈 2: R2(A)=10 · R1(A)=10 · W1(A ← 9) · C1 · R2(A)=9 · C2
  const pool = anomPool(), q2 = isoRun({ init: { A: 10 }, rows: 2, tx: { 1: pool.sell1, 2: pool.look2 } }, [2, 1, 1, 1, 2, 2], "NONE");
  c.eq(q2.hist.map((e) => e.val == null ? e.text : e.text + "=" + e.val).join(" "), "R2(A)=10 R1(A)=10 W1(A ← a − 1)=9 C1 R2(A)=9 C2", "퀴즈 2 스케줄");
  c.ok(q2.anomalies.nonrep.length && !q2.anomalies.dirty.length && !q2.anomalies.lost.length, "퀴즈 2 = 반복 불가능 읽기");
}

/* ---------- 격리 수준 표 ---------- */
{
  const M = isoMatrix();
  const exp = { lost: [12, 12, 0, 0], dirty: [2, 0, 0, 0], nonrep: [6, 6, 0, 0], phantom: [3, 3, 3, 0] }, nn = { lost: 20, dirty: 6, nonrep: 20, phantom: 10 };
  Object.keys(exp).forEach((k) => LVS.forEach((l, i) => { c.eq(M[k][l].k, exp[k][i], `${k} ${l}`); c.eq(M[k][l].n, nn[k], `${k} 순서 수`); }));
  c.eq([M.lost.RR.dl, M.lost.SER.dl], [12, 12], "RR·SER 갱신 손실 예의 교착 12");
  c.has("20가지 중 12가지 순서에서 나타나고", "표 본문"); c.has("같은 12가지 순서가 교착 상태로 끝난다", "표 본문");
  c.has("모두 10가지다", "팬텀 whatif"); c.has("3가지", "팬텀 whatif 정답");
  // 대표 순서: 표준 표와 같다(더티·반복 불가능·팬텀)
  const std = { dirty: [true, false, false, false], nonrep: [true, true, false, false], phantom: [true, true, true, false] };
  Object.keys(std).forEach((k) => c.eq(LVS.map((l) => M[k][l].def), std[k], `대표 순서 ${k} = 표준 표`));
  c.eq(interleavings(3, 3).length, 20, "C(6,3)"); c.eq(interleavings(2, 2).length, 6, "C(4,2)"); c.eq(interleavings(3, 2).length, 10, "C(5,2)");
}

/* ---------- 모형의 독립 검증 ---------- */
// 실행된 스케줄을 DB.sched 꼴로(Q는 P를 읽기, I는 P에 쓰기로 본다)
const toSched = (r) => r.hist.filter((e) => e.op !== "wait").map((e) => ({ t: e.t, op: e.op === "Q" ? "R" : e.op === "I" ? "W" : e.op, item: e.op === "C" || e.op === "A" ? null : e.item }));
// 정의대로 다시 짠 판정기
function detect(r) {
  const ex = r.hist.filter((e) => e.op !== "wait"), endAt = {}, out = new Set();
  ex.forEach((e, i) => { if (e.op === "C" || e.op === "A") endAt[e.t] = i; });
  const fin = (t) => (endAt[t] == null ? Infinity : endAt[t]);
  ex.forEach((e, j) => {
    if (e.op !== "R" && e.op !== "Q") return;
    for (let i = 0; i < j; i++) { const w = ex[i]; if ((w.op === "W" || w.op === "I") && w.t !== e.t && w.item === e.item && fin(w.t) > j) out.add("dirty"); }
  });
  const by = {};
  ex.forEach((e, i) => { if (e.op === "R" || e.op === "Q") { const k = e.t + e.op + e.item; (by[k] = by[k] || []).push(i); } });
  Object.values(by).forEach((ix) => { for (let a = 0; a + 1 < ix.length; a++) { const i = ix[a], j = ix[a + 1], own = ex.slice(i, j).some((e) => e.t === ex[i].t && (e.op === "W" || e.op === "I") && e.item === ex[i].item); if (!own && ex[i].val !== ex[j].val) out.add(ex[i].op === "R" ? "nonrep" : "phantom"); } });
  const aborted = new Set(ex.filter((e) => e.op === "A").map((e) => e.t)), committed = new Set(ex.filter((e) => e.op === "C").map((e) => e.t));
  ex.forEach((w, k) => {
    if (w.op !== "W" || !w.dep || !committed.has(w.t)) return;
    let i = k - 1; while (i >= 0 && !(ex[i].t === w.t && ex[i].op === "R" && ex[i].item === w.item)) i--;
    if (i >= 0 && ex.slice(i + 1, k).some((e) => e.op === "W" && e.t !== w.t && e.item === w.item && !aborted.has(e.t))) out.add("lost");
  });
  return [...out].sort();
}
{
  const pool = anomPool(), names = Object.keys(pool);
  let n = 0, seenKinds = new Set();
  for (const a of names) for (const b of names) {
    if (a === b) continue;
    const scn = { init: { A: 10, B: 7 }, rows: 2, tx: { 1: pool[a], 2: pool[b] } };
    for (const o of interleavings(pool[a].length, pool[b].length)) for (const lv of ["NONE", ...LVS]) {
      const r = isoRun(scn, o, lv), mine = Object.keys(r.anomalies).filter((k) => r.anomalies[k].length).sort();
      c.eq(mine, detect(r), `판정기 = 정의(${a}, ${b}, ${lv})`); n++;
      mine.forEach((k) => seenKinds.add(lv + k));
      if (lv !== "NONE") c.ok(!mine.includes("dirty") || lv === "RU", "RC 이상은 더티 읽기 없음");
      if (lv === "RR" || lv === "SER") c.ok(!mine.includes("nonrep") && !mine.includes("lost"), "RR 이상은 반복 불가능 읽기·갱신 손실 없음");
      if (lv === "SER") {
        c.eq(mine, [], "SERIALIZABLE은 이상 없음");
        c.ok(DB.sched.isConflictSerializable(toSched(r)).ok, "SERIALIZABLE 실행은 충돌 직렬 가능(DB.sched)");
        c.ok(isoSerialMatch(scn, r).ok, "SERIALIZABLE 결과 = 직렬 실행");
        c.ok(DB.sched.isStrict(toSched(r)).ok, "잠금 모형의 실행은 엄격 스케줄");
      }
      if (lv !== "NONE") c.ok(DB.sched.isStrict(toSched(r).filter((x) => x.op !== "R")).ok, "쓰기 잠금은 커밋까지: 더티 쓰기 없음");
      if ((mine.includes("lost") || mine.includes("nonrep")) && !r.aborted.length) c.ok(!DB.sched.isConflictSerializable(toSched(r)).ok, "갱신 손실·반복 불가능 읽기는 충돌 직렬 불가능");
    }
  }
  c.ok(n > 1500 && ["NONElost", "RUdirty", "RCnonrep", "RRphantom", "RClost"].every((k) => seenKinds.has(k)), "모든 종류가 실제로 나온다");
}

/* ---------- 직접 해보기 판정 ---------- */
{
  const KIND = ["lost", "dirty", "nonrep", "phantom", "none"], cnt = {};
  for (let seed = 1; seed <= 300; seed++) {
    const p = anomProblem(seed);
    c.ok(p != null, "문제가 만들어진다");
    const kinds = detect(p.run);
    c.ok(kinds.length <= 1 && (kinds[0] || "none") === p.answer, "정답 = 정의대로 판정");
    c.ok(!p.run.waits && !p.run.deadlocks, "주어진 순서 그대로 실행");
    KIND.forEach((k) => { const j = judgeAnom(p, k); c.eq(j.ok, k === p.answer, "judgeAnom 정오"); c.ok(j.why.length > 15 && !/undefined|NaN/.test(j.why), "judgeAnom 이유"); });
    cnt[p.answer] = (cnt[p.answer] || 0) + 1;
  }
  c.ok(KIND.every((k) => cnt[k] >= 30), "다섯 답이 고루 나온다");
  c.eq([josa("T1", "이/가"), josa("T2", "이/가"), josa("A", "을/를"), josa(10, "과/와"), josa(9, "과/와"), josa("갱신 손실", "이/가")], ["T1이", "T2가", "A를", "10과", "9와", "갱신 손실이"], "조사");
}

/* ---------- 애플리케이션 대처 ---------- */
{
  const R = Object.fromEntries(["naive", "lock", "atomic", "opt"].map((m) => [m, fixSim(m, 20, 5, 1)]));
  c.eq([R.naive.lost, R.naive.final], [16, 96], "대책 없음: 손실 16, 재고 96"); c.has("갱신 손실이 16건이라 재고가 80이 아니라 96으로", "본문");
  c.eq(Math.round(R.lock.meanLat), 53, "FOR UPDATE 평균 53 ms"); c.has("평균 53 ms", "본문");
  c.eq(R.opt.retries, 159, "버전 열 재시도 159"); c.has("재시도가 159번", "본문");
  c.eq(R.atomic.meanLat, 5.25, "원자적 5.25 ms"); c.has("5.25 ms로 끝난다", "본문");
  c.ok(fixSim("opt", 20, 0, 1).retries < R.opt.retries / 3, "지연 0이면 재시도가 크게 준다(whatif)");
  // FOR UPDATE의 닫힌 식: 도착 순서 FIFO, 쥐는 시간 = 2 왕복 + 지연
  const lockClosed = (n, d, seed) => { const r = DB.rng(seed), a = DB.range(n, () => r() * 20).sort((x, y) => x - y); let free = 0; const lat = a.map((t) => { const g = Math.max(t, free); free = g + 2 * 0.5 + d; return free + 0.25 - t; }); return DB.mean(lat); };
  for (let seed = 1; seed <= 40; seed++) {
    const n = 1 + (seed * 7) % 50, d = seed % 21;
    ["lock", "atomic", "opt"].forEach((m) => { const r = fixSim(m, n, d, seed); c.eq([r.lost, r.final], [0, 100 - n], `${m}는 손실 없음`); });
    c.near(fixSim("lock", n, d, seed).meanLat, lockClosed(n, d, seed), 1e-9, "FOR UPDATE = FIFO 닫힌 식");
    c.near(fixSim("atomic", n, d, seed).meanLat, d + 0.25, 1e-9, "원자적 = 지연 + 반 왕복");
    c.eq(fixSim("naive", n, 25, seed).final, 99, "지연이 도착 창보다 길면 모두 100을 읽고 99를 쓴다");
    c.eq(fixSim("opt", n, d, seed, { window: 1e7 }).retries, 0, "도착이 넓게 흩어지면 재시도 없음");
  }
  c.eq(fixSim("naive", 1, 5, 1).lost, 0, "손님 한 명은 손실 없음");
  ["naive", "lock", "atomic", "opt"].forEach((m) => { const r = fixSim(m, 1, 0, 3); c.ok(Number.isFinite(r.meanLat) && Number.isFinite(r.maxLat), "1명·지연 0에서 유한"); });
  c.has("손님 20명이 20 ms 사이에", "본문"); c.has("0.5 ms", "왕복 가정");
}

/* ---------- 사실과 표 ---------- */
c.has("하더와 로이터가 1983년", "ACID 1983"); c.has("1995년 베렌슨 등은", "베렌슨 1995"); c.has("9.1(2011)", "SSI 9.1");
c.has("PostgreSQL과 Oracle, SQL Server의 기본은 READ COMMITTED이고, MySQL InnoDB의 기본은 REPEATABLE READ다", "기본값");
c.done();
