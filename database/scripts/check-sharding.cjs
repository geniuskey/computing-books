/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 20장 파티셔닝과 분산 트랜잭션: 본문 숫자(크기 어림, 재분배 비율, 흩어 모으기 지연, 2PC 시간)와
   장 안의 시뮬레이션 함수(해시 링, 샤드 질의, 2PC, Raft, 직접 해보기 판정)를 독립적인 방법으로 다시 확인한다. */
const { DB, check } = require("./lib/chapter.cjs");
const c = check("sharding");
const fn = (n, d) => c.fn(n, d);
const hash32 = fn("hash32"), partLoad = fn("partLoad", ["hash32"]), shardsTouched = fn("shardsTouched", ["hash32"]);
const ringBuild = fn("ringBuild", ["hash32"]), ringOwner = fn("ringOwner"), ringShares = fn("ringShares");
const moveStats = fn("moveStats", ["hash32", "ringBuild", "ringOwner"]), loadCV = fn("loadCV", ["hash32", "ringBuild", "ringShares"]);
const makeMoveProblem = fn("makeMoveProblem", ["ringOwner"]), judgeMove = fn("judgeMove");
const shardDBs = fn("shardDBs"), scatterQuery = fn("scatterQuery"), scatterLatency = fn("scatterLatency"), twoPC = fn("twoPC"), raftSim = fn("raftSim");
const H = (n) => DB.sum(DB.range(n, (k) => 1 / (k + 1)));

/* 1. 크기 어림 */
c.eq(48000000 * 200, 9.6e9, "9.6 GB"); c.has("48,000,000 × 200 B = 9.6 GB", "주문 상품 크기");
c.eq(48000000 * 200 * 100, 9.6e11, "100배면 960 GB"); c.has("960 GB", "100배 크기"); c.eq(40 * 100, 4000, "초당 4,000건"); c.has("초당 4,000건", "100배 쓰기");

/* 2. 해시 함수: BigInt로 다시 짠 FNV-1a + murmur3 fmix와 같다 */
const ref32 = (s) => {
  const M = 0xffffffffn; let h = 2166136261n;
  for (const ch of String(s)) for (let i = 0; i < ch.length; i++) { h ^= BigInt(ch.charCodeAt(i)); h = (h * 16777619n) & M; }
  h ^= h >> 16n; h = (h * 0x85ebca6bn) & M; h ^= h >> 13n; h = (h * 0xc2b2ae35n) & M; h ^= h >> 16n; return Number(h);
};
["", "a", "S1/0", "key/0/17", "b123457/3", "m1200000", "한글 키"].forEach((s) => c.eq(hash32(s), ref32(s), `hash32("${s}")`));
for (let i = 0; i < 300; i++) c.eq(hash32("k" + i), ref32("k" + i), "hash32 = 참조 구현");
{ const B = new Array(16).fill(0); for (let i = 0; i < 32000; i++) B[hash32("u" + i) % 16]++; c.ok(DB.max(B) / DB.min(B) < 1.15, "해시가 고르다"); }

/* 3. 파티션 키와 핫스팟 */
for (const key of ["date", "member", "bookRange", "bookHash", "bookSalt"]) for (const N of [2, 5, 8, 16]) for (const hot of [0, 0.3, 0.6]) {
  const r = partLoad({ key, N, hot, salt: 8, reqs: 20000, seed: 1 });
  c.eq(DB.sum(r.load), 20000, "쓰기 합"); c.near(r.ratio, (DB.max(r.load) / 20000) * N, 1e-9, "불균형 배수");
  if (key === "date") c.eq(r.load[N - 1], 20000, "날짜 범위: 오늘 쓰기는 모두 마지막 샤드");
  if (key === "member") c.ok(r.ratio < 1.12, "회원 해시는 고르다(신간과 무관)");
  if ((key === "bookHash" || key === "bookRange") && hot) c.ok(r.top >= hot, "도서로 나누면 신간 비중 이상이 한 샤드에");
  if (key === "bookSalt" && hot >= 0.3 && N >= 8) c.ok(r.ratio < partLoad({ key: "bookHash", N, hot, salt: 8, reqs: 20000, seed: 1 }).ratio * 0.6, "접미사가 핫스팟을 낮춘다");
}
{
  const r = partLoad({ key: "bookHash", N: 8, hot: 0.3, salt: 8, reqs: 20000, seed: 1 });
  c.near(r.top, 0.3 + 0.7 / 8, 0.02, "가장 바쁜 샤드 ≈ 38.75%"); c.near(0.7 / 8, 0.0875, 1e-12, "8.75%");
  ["30 + 8.75 = 38.75%", "70% / 8 = 8.75%", "약 39%"].forEach((s) => c.has(s, "예측 해설"));
}
// 닿는 샤드 수: 정의대로
for (const N of [2, 3, 8, 16]) {
  ["date", "member", "bookRange", "bookHash", "bookSalt"].forEach((key) => {
    c.eq(shardsTouched(key, "member", N, 8), key === "member" ? 1 : N, "회원 질의");
    c.eq(shardsTouched(key, "today", N, 8), key === "date" ? 1 : N, "오늘 질의");
    const want = key === "bookRange" || key === "bookHash" ? 1 : key === "bookSalt" ? new Set([0, 1, 2, 3, 4, 5, 6, 7].map((j) => ref32("b123457/" + j) % N)).size : N;
    c.eq(shardsTouched(key, "book", N, 8), want, "신간 질의");
  });
}

/* 4. 해시 링 */
for (let seed = 1; seed <= 20; seed++) {
  const names = DB.range(2 + (seed % 7), (i) => "S" + (i + 1)), ring = ringBuild(names, 1 + (seed % 5) * 3, seed);
  const brute = (x) => { const after = ring.filter((p) => p.pos >= x); return (after.length ? after[0] : ring[0]).node; };
  for (let j = 0; j < 200; j++) { const x = ref32("q" + seed + "/" + j) / 4294967296; c.eq(ringOwner(ring, x), brute(x), "ringOwner = 선형 탐색"); }
  c.near(DB.sum(Object.values(ringShares(ring))), 1, 1e-9, "몫의 합 = 1");
}
for (const N of [2, 4, 6, 10, 16]) for (const salt of [1, 2, 3]) {
  const m = moveStats(N, 64, 3000, salt);
  c.ok(m.onlyToNew, "옮겨진 키는 새 서버로만 간다");
  c.near(m.mod, N / (N + 1), 0.03, `mod-N 옮김 ≈ N/(N+1) (N=${N})`);
  c.near(m.ring, 1 / (N + 1), 0.06, `일관 해싱 옮김 ≈ 1/(N+1) (N=${N})`);
}
c.near(4 / 5, 0.8, 1e-12, "4/5"); c.has("4/5 = 80%", "본문 80%"); c.has("N = 4이면 80%와 20%, N = 10이면 90.9%와 9.1%다", "수식 설명");
c.near(10 / 11, 0.909, 5e-4, "90.9%"); c.near(1 / 11, 0.091, 5e-4, "9.1%"); c.near(1e7 * 10 / 11 / 1e4, 909, 0.5, "909만"); c.near(1e7 / 11 / 1e4, 91, 0.5, "91만");
c.has("10/11 ≈ 90.9%로 약 909만 개", "예측 해설"); c.has("곧 91만 개", "예측 해설");
for (const v of [1, 4, 16, 64, 256]) { const cv = DB.mean(DB.range(8, (k) => loadCV(8, v, 100 + k))); c.ok(cv > 0.55 / Math.sqrt(v) && cv < 1.35 / Math.sqrt(v), `변동 계수 ≈ 1/√v (v=${v}: ${cv.toFixed(3)})`); }

/* 5. 직접 해보기: 옮겨질 키 */
for (let seed = 1; seed <= 200; seed++) for (const v of [1, 2]) {
  const pr = makeMoveProblem(seed, v);
  c.eq(pr.before.length, 4 * v, "점 수"); c.eq(pr.after.length, 5 * v, "E 추가 후 점 수"); c.eq(pr.keys.length, 12, "키 12개");
  const own = (ring, x) => { const a = ring.filter((p) => p.pos >= x); return (a.length ? a[0] : ring[0]).node; };
  const ans = pr.keys.map((x, i) => (own(pr.before, x) !== own(pr.after, x) ? i : -1)).filter((i) => i >= 0);
  c.eq(pr.answer, ans, "정답 = 선형 탐색으로 다시 계산");
  c.ok(pr.answer.every((i) => own(pr.after, pr.keys[i]) === "E"), "옮겨진 키는 E로만");
  c.ok(judgeMove(pr, pr.answer.slice().reverse()).ok, "정답 판정(순서 무관)");
  const wrong = DB.range(12).find((i) => !pr.answer.includes(i));
  if (wrong != null) { const j = judgeMove(pr, pr.answer.concat([wrong])); c.ok(!j.ok && j.extra.includes(wrong), "남는 키 판정"); }
  if (pr.answer.length) { const j = judgeMove(pr, pr.answer.slice(1)); c.ok(!j.ok && j.missing.length === 1, "빠뜨린 키 판정"); }
}

/* 6. 샤드 질의: 모은 결과 = 한 대에서 돌린 결과 */
{
  const full = DB.sample(), base = "SELECT o.order_id, o.member_id, oi.book_id, oi.qty FROM orders o JOIN order_items oi ON oi.order_id = o.order_id WHERE ";
  for (let N = 2; N <= 8; N++) {
    const sh = shardDBs(N);
    c.eq(DB.sum(sh.map((db) => DB.sql("SELECT COUNT(*) FROM orders", db).rows[0][0])), 32, "주문이 빠짐없이 나뉜다");
    c.eq(DB.sum(sh.map((db) => DB.sql("SELECT COUNT(*) FROM order_items", db).rows[0][0])), 55, "주문 상품이 빠짐없이 나뉜다");
    sh.forEach((db, k) => c.eq(DB.sql(`SELECT COUNT(*) FROM orders WHERE member_id % ${N} <> ${k}`, db).rows[0][0], 0, "샤드 k에는 member_id mod N = k만"));
    for (let m = 1; m <= 12; m++) {
      const r = scatterQuery(sh, "member", m, "local"), one = DB.sql(base + `o.member_id = ${m}`, full);
      c.ok(DB.sameResult({ ok: true, columns: one.columns, rows: r.rows, rowCount: r.rows.length }, one).ok, "회원 질의 결과가 같다"); c.eq(r.targets, [m % N], "회원 질의는 샤드 하나");
    }
    for (let b = 1; b <= 16; b++) {
      const one = DB.sql(base + `oi.book_id = ${b}`, full), loc = scatterQuery(sh, "book", b, "local"), glo = scatterQuery(sh, "book", b, "global");
      c.ok(DB.sameResult({ ok: true, columns: one.columns, rows: loc.rows, rowCount: loc.rows.length }, one).ok, "로컬 인덱스 결과가 같다");
      c.ok(DB.sameResult({ ok: true, columns: one.columns, rows: glo.rows, rowCount: glo.rows.length }, one).ok, "글로벌 인덱스 결과가 같다");
      c.eq(loc.contacted, N, "로컬 인덱스는 모든 샤드");
      const ms = [...new Set(one.rows.map((r) => r[1] % N))].sort((a, b2) => a - b2);
      c.eq(glo.targets, ms, "글로벌 인덱스는 산 회원의 샤드에만"); c.eq(glo.contacted, ms.length + 1, "인덱스 파티션 하나 + 해당 샤드");
    }
  }
  const sh6 = shardDBs(6), g = scatterQuery(sh6, "book", 8, "global");
  c.eq([g.contacted, g.targets.length, g.rows.length], [3, 2, 3], "도서 8, 샤드 6개: 글로벌은 3곳, 결과 3행");
  c.has("도서 8을 산 회원(5, 5, 3)", "도서 8 구매 회원"); c.eq(DB.sql("SELECT o.member_id FROM orders o JOIN order_items oi ON oi.order_id = o.order_id WHERE oi.book_id = 8 ORDER BY o.order_id", full).rows.map((r) => r[0]), [5, 5, 3], "도서 8의 회원");
}
/* 7. 흩어 모으기 지연 */
for (const N of [1, 2, 4, 8, 16, 32]) c.near(scatterLatency(N, 2, 0.5, 20000, 5), 0.5 + 2 * H(N), 0.06 * (0.5 + 2 * H(N)), `지연 ≈ RTT + μH_N (N=${N})`);
c.near(0.5 + 2 * H(1), 2.5, 1e-12, "2.5 ms"); c.has("0.5 + 2 = 2.5 ms", "샤드 하나");
c.near(H(16), 3.38, 0.005, "H16 ≈ 3.38"); c.near(0.5 + 2 * H(16), 7.26, 0.005, "7.26 ms"); c.has("0.5 + 2 × H₁₆(≈ 3.38) ≈ 7.26 ms", "샤드 16개");
c.near((0.5 + 2 * H(16)) / 2.5, 2.9, 0.01, "2.9배"); c.has("약 2.9배", "2.9배");
c.near(H(4), 2.08, 0.005, "H4"); c.near(2 * H(4), 4.17, 0.005, "4.17"); c.near(0.5 + 2 * H(4), 4.67, 0.005, "4.67"); c.has("μH₄ = 2 × 2.083 ≈ 4.17 ms", "퀴즈 해설"); c.has("약 4.67 ms", "퀴즈 정답");

/* 8. 2단계 커밋 */
{
  const base = { n: 3, no: -1, rtt: 0.5, flush: 0.1, recover: 30000 };
  const ok = twoPC(Object.assign({}, base, { crash: "none" }));
  c.near(ok.decideAt, 0.7, 1e-9, "결정 0.7 ms"); c.near(ok.lastDone, 1.05, 1e-9, "잠금 해제 1.05 ms"); c.eq(ok.decision, "COMMIT", "모두 YES면 COMMIT");
  c.near(0.25 + 0.1 + 0.25 + 0.1, 0.7, 1e-12, "0.25 + 0.1 + 0.25 + 0.1"); ["결정까지 0.7 ms", "1.05 ms다"].forEach((s) => c.has(s, "2PC 시간"));
  const no = twoPC(Object.assign({}, base, { crash: "none", no: 2 }));
  c.eq(no.decision, "ABORT", "NO가 있으면 ABORT"); c.near(no.decideAt, 0.6, 1e-9, "NO를 받자마자 결정"); c.near(no.P[2].doneAt, 0.25, 1e-9, "NO를 보낸 참여자는 곧바로 끝");
  for (const rec of [1000, 30000, 60000]) {
    const a = twoPC(Object.assign({}, base, { crash: "coord-after", recover: rec })), b = twoPC(Object.assign({}, base, { crash: "coord-before", recover: rec })), p = twoPC(Object.assign({}, base, { crash: "part", recover: rec }));
    c.eq(a.decision, "COMMIT", "결정 기록 뒤 장애: 결정은 COMMIT 그대로"); c.near(a.maxUnsure, rec + 0.7, 1e-6, "불확실 시간 = 복구 시간 + 0.7 ms");
    c.eq(b.decision, "ABORT", "결정 기록 전 장애: 추정 취소"); c.ok(b.maxUnsure >= rec, "결정 기록 전 장애도 막힌다");
    c.near(p.P[1].doneAt, 1.05, 1e-9, "참여자 장애: 다른 참여자는 제때 끝"); c.near(p.P[0].doneAt, 0.35 + rec + 0.5 + 0.1, 1e-6, "죽은 참여자는 돌아와 묻고 끝");
    [a, b, p, ok, no].forEach((r) => { c.ok(r.ev.every((e, i) => !i || e.t >= r.ev[i - 1].t), "사건은 시간 순서"); c.ok(r.P.every((x) => x.vote === "NO" || x.doneAt >= r.decideAt), "YES 참여자는 결정 뒤에야 끝난다"); });
  }
}

/* 9. Raft: 안전성(임기마다 리더 하나, 커밋된 항목은 바뀌지 않고 이후 리더에 모두 있다)과 진행 */
for (const scn of ["crash", "part"]) for (const same of [false, true]) for (let seed = 1; seed <= 25; seed++) {
  const script = scn === "crash" ? [{ t: 1000, type: "crash" }, { t: 2200, type: "recover" }] : [{ t: 1000, type: "part" }, { t: 2200, type: "heal" }];
  const r = raftSim({ n: 5, seed, delay: 0.25, hb: 50, tmin: 150, tmax: 300, same, end: 3200, writeFrom: 300, writeEvery: 200, script });
  const leaders = {}, committed = {};
  // committed[k] = [값, 처음 커밋을 본 때의 가장 큰 임기]. 그보다 큰 임기의 리더는 그 항목을 가져야 한다(리더 완전성)
  r.ev.forEach((e) => {
    const maxTerm = Math.max(...e.nodes.map((nd) => nd.term));
    e.nodes.forEach((nd, i) => {
      if (nd.role === "L") { (leaders[nd.term] = leaders[nd.term] || new Set()).add(i); Object.entries(committed).forEach(([idx, [val, tc]]) => { if (nd.term > tc) { const x = nd.log[idx - 1]; c.ok(x && x.term + ":" + x.cmd === val, "이후 임기의 리더는 커밋된 항목을 모두 가진다"); } }); }
      for (let k = 1; k <= nd.commit; k++) { const val = nd.log[k - 1].term + ":" + nd.log[k - 1].cmd; if (committed[k] == null) committed[k] = [val, maxTerm]; else c.eq(val, committed[k][0], "커밋된 항목은 바뀌지 않는다"); }
    });
  });
  Object.values(leaders).forEach((s) => c.ok(s.size === 1, "임기마다 리더는 하나"));
  const ev0 = r.ev.find((e) => e.kind === "crash" || e.kind === "part"), nl = ev0 && r.ev.find((e) => e.t > ev0.t && e.kind === "leader");
  if (!same) { c.ok(ev0 && nl && nl.t - ev0.t < 800, "사건 뒤 800 ms 안에 새 리더"); c.ok(Object.keys(committed).length >= 10, "쓰기가 커밋된다"); }
  else { c.eq(r.ev.filter((e) => e.kind === "leader").length, 0, "모두 같은 타임아웃이면 표가 갈려 리더가 없다"); }
  if (scn === "part" && !same) { c.ok(r.dropped > 0, "분할된 소수 쪽 쓰기는 버려진다"); const last = r.ev[r.ev.length - 1]; c.ok(last.nodes.every((nd) => nd.log.length === last.nodes[0].log.length), "분할이 풀리면 로그가 같아진다"); }
  if (scn === "crash" && !same) c.eq(r.dropped, 0, "장애만 있으면 버리는 항목이 없다");
}
c.near(0.1 + 0.5 + 0.1, 0.7, 1e-12, "Raft 커밋 0.7 ms"); c.has("0.1 + 0.5 + 0.1 = 0.7 ms", "Raft 커밋 시간");
c.eq(Math.floor(5 / 2) + 1, 3, "5의 과반수"); c.eq(5 - 3, 2, "2개 견딤"); c.eq(4 - (Math.floor(4 / 2) + 1), 1, "4개는 1개 견딤"); c.has("4개의 과반수는 3", "과반수");
c.has("그림 20-4.", "그림 번호");
c.done();
