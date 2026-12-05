/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 19장 복제: 본문 숫자(커밋 지연, 잃는 커밋, 정족수 확률, LWW 예)와 장 안의 시뮬레이션 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node database/scripts/check-replication.cjs --print   주요 시뮬레이션 숫자를 출력한다 */
const { DB, check } = require("./lib/chapter.cjs");
const c = check("replication");
const fn = (n, d) => c.fn(n, d);
const replTimeline = fn("replTimeline"), failoverLoss = fn("failoverLoss"), lagSim = fn("lagSim"), classifyReads = fn("classifyReads");
const makeSpot = fn("makeSpot", ["classifyReads"]), explainSpot = fn("explainSpot", ["classifyReads"]), judgeSpot = fn("judgeSpot", ["classifyReads", "explainSpot"]);
const failoverRun = fn("failoverRun"), lwwSim = fn("lwwSim"), quorumSim = fn("quorumSim"), staleTheory = fn("staleTheory");
const binom = (n, k) => { if (k < 0 || k > n) return 0; let p = 1; for (let i = 1; i <= k; i++) p = (p * (n - k + i)) / i; return Math.round(p); };

if (process.argv[2] === "--print") {
  ["async", "semi", "sync"].forEach((mode) => { const L = DB.range(20, (s) => failoverLoss(replTimeline({ mode, rtts: [0.5, 150], flush: 0.1, rate: 40, lag: 500, n: 280, seed: s + 1 }), 5000).lost.length); console.log(mode, L.join(","), DB.mean(L)); });
  ["any", "sticky", "leader", "lsn"].forEach((s) => [300, 2000].forEach((lag) => { const r = lagSim({ strategy: s, m: 3, lagMean: lag, gap: 300, reads: 5, sessions: 3000, window: 1000, seed: 1 }); console.log(s, lag, r.ryw / r.reads, r.mono / Math.max(1, r.monoChances), r.leader / r.reads, r.wait / r.reads); }));
  [0, 200, 1000].forEach((sk) => [75, 0.25].forEach((d) => { const r = lwwSim({ rate: 5, dur: 5000, delay: d, skew: sk, seed: 1 }); console.log("lww", sk, d, r.n, r.final, r.lost); }));
  process.exit(0);
}

/* 1. 커밋 지연(디스크 쓰기 0.1 ms, 흔들림 없이) */
const lat = (mode, rtts) => replTimeline({ mode, rtts, flush: 0.1, rate: 40, lag: 0, n: 5, seed: 1, jitter: false }).map((x) => x.lat);
lat("async", [0.5, 150]).forEach((v) => c.near(v, 0.1, 1e-9, "비동기 커밋 0.1 ms"));
lat("semi", [0.5, 150]).forEach((v) => c.near(v, 0.7, 1e-9, "반동기 커밋 0.7 ms"));
lat("sync", [0.5, 150]).forEach((v) => c.near(v, 150.2, 1e-9, "동기(모두) 커밋 150.2 ms"));
c.near(0.1 + 0.5 + 0.1, 0.7, 1e-12, "0.1 + 0.5 + 0.1"); c.near(0.7 / 0.1, 7, 1e-9, "비동기의 7배");
c.near(1000 / 150.2, 6.7, 0.05, "초당 6.7번");
["0.1 + 0.5 + 0.1 = 0.7 ms", "0.1 + 150 + 0.1 = 150.2 ms", "1000 / 150.2 ≈ 6.7번", "비동기보다 7배", "40 × 0.5 = 20건", "약 150.2 ms", "기본 10초"].forEach((s) => c.has(s, "커밋 지연 본문"));
c.has("<b>0.7 ms</b>".replace(/<\/?b>/g, ""), "퀴즈 0.7 ms");
// 시각표의 불변식: 팔로워는 로그를 순서대로 받고, 커밋은 리더 쓰기 이후다
for (let seed = 1; seed <= 30; seed++) for (const mode of ["async", "semi", "sync"]) {
  const tx = replTimeline({ mode, rtts: [0.5, seed % 2 ? 150 : 0.5], flush: 0.1, rate: 10 + seed * 5, lag: (seed % 5) * 200, n: 120, seed });
  c.ok(tx.every((x, i) => i === 0 || x.recv.every((rc, j) => rc >= tx[i - 1].recv[j])), "팔로워는 LSN 순서대로 받는다");
  c.ok(tx.every((x) => x.commit >= x.fl - 1e-9 && x.recv.every((rc, j) => x.ack[j] > rc)), "커밋 ≥ 리더 쓰기, 확인 > 받음");
  if (mode === "semi") c.ok(tx.every((x) => Math.abs(x.commit - Math.min(...x.ack)) < 1e-9), "반동기 = 첫 확인");
  if (mode === "sync") c.ok(tx.every((x) => Math.abs(x.commit - Math.max(...x.ack)) < 1e-9), "동기 = 마지막 확인");
  // failoverLoss를 정의대로 다시: 각 팔로워가 받은 것은 앞부분(prefix)이고, 가장 긴 앞부분을 승격한다
  for (const crash of [1500, 3000, 5000]) {
    const L = failoverLoss(tx, crash);
    const pre = tx[0].recv.map((_, j) => { let k = 0; while (k < tx.length && tx[k].recv[j] <= crash) k++; return k; });
    c.eq(L.have, pre, "받은 개수 = 앞부분 길이");
    const best = pre.indexOf(Math.max(...pre)), lost = tx.filter((x) => x.commit <= crash && x.i >= pre[best]).map((x) => x.i);
    c.eq(L.lost, lost, "잃은 커밋 = 확인받았지만 승격한 팔로워의 앞부분 밖");
    if (mode !== "async") c.eq(L.lost.length, 0, "반동기·동기는 확인받은 커밋을 잃지 않는다");
  }
}
// 비동기: 잃는 커밋 ≈ 초당 커밋 × 복제 지연(40 × 0.5 = 20)
{
  const L = DB.range(40, (s) => failoverLoss(replTimeline({ mode: "async", rtts: [0.5, 150], flush: 0.1, rate: 40, lag: 500, n: 280, seed: s + 1 }), 5000).lost.length);
  c.near(DB.mean(L), 40 * 0.5, 2, "비동기 평균 잃는 커밋 ≈ 20");
}

/* 2. 복제 지연과 읽기 전략 */
{
  // 아무 팔로워: k번째 읽기 시각 ~ 감마(k, 300), P(안 보임) = E[e^(−t/μ)] = (μ/(μ+300))^k
  for (const mu of [100, 300, 1000, 2000]) {
    const r = lagSim({ strategy: "any", m: 3, lagMean: mu, gap: 300, reads: 5, sessions: 6000, window: 1000, seed: 3 });
    const th = DB.mean(DB.range(5, (k) => Math.pow(mu / (mu + 300), k + 1)));
    c.near(r.ryw / r.reads, th, 0.015, `아무 팔로워 위반 비율(평균 지연 ${mu})`);
    const s = lagSim({ strategy: "sticky", m: 3, lagMean: mu, gap: 300, reads: 5, sessions: 6000, window: 1000, seed: 3 });
    c.eq(s.mono, 0, "세션 고정은 단조 읽기 위반이 없다"); c.near(s.ryw / s.reads, th, 0.015, "세션 고정도 자기 쓰기 읽기 비율은 같다");
    const l = lagSim({ strategy: "lsn", m: 3, lagMean: mu, gap: 300, reads: 5, sessions: 2000, window: 1000, seed: 3 });
    c.ok(l.ryw === 0 && l.mono === 0 && l.wait > 0, "LSN 기다리기는 위반 0, 대기 > 0");
  }
  const a = lagSim({ strategy: "leader", m: 3, lagMean: 300, gap: 300, reads: 5, sessions: 3000, window: 1000, seed: 1 });
  const b = lagSim({ strategy: "leader", m: 3, lagMean: 2000, gap: 300, reads: 5, sessions: 3000, window: 1000, seed: 1 });
  c.ok(a.ryw / a.reads < 0.01 && b.ryw / b.reads > 0.1 && b.mono / b.monoChances > 0.1, "1초 동안 리더: 지연 2초에서 두 위반이 다시 생긴다");
  c.near(Math.exp(-1000 / 2000), 0.61, 0.005, "e^(−1/2) ≈ 61%"); c.has("e^(−1/2) ≈ 61%", "예측 해설");
}

/* 3. 직접 해보기: 깨진 보장 찾기 */
// 독립 구현: 읽기마다 보인 쓰기의 집합을 만든 뒤 정의를 집합 연산으로 확인한다
const brute = (sc) => {
  const vis = sc.reads.map((rd) => new Set(sc.writes.filter((w) => rd.applied[w.part] >= w.lsn).map((w) => w.id)));
  const out = new Set();
  sc.reads.forEach((rd, i) => {
    const mine = sc.writes.filter((w) => w.who === rd.who && w.t < rd.t).map((w) => w.id);
    if (mine.some((id) => !vis[i].has(id))) out.add("ryw");
    sc.reads.forEach((e, j) => { if (e.who === rd.who && e.t < rd.t && [...vis[j]].some((id) => !vis[i].has(id))) out.add("mono"); });
    if ([...vis[i]].some((id) => sc.writes[id].dep != null && !vis[i].has(sc.writes[id].dep))) out.add("prefix");
  });
  return ["ryw", "mono", "prefix"].filter((k) => out.has(k));
};
{
  const LBL = ["none", "ryw", "mono", "prefix"], cnt = {};
  for (let seed = 1; seed <= 150; seed++) for (const want of LBL) {
    const sc = makeSpot(seed, want);
    c.ok(sc != null, `문제를 만들 수 있다(${seed}, ${want})`);
    c.eq(classifyReads(sc), brute(sc), "classifyReads = 집합으로 다시 계산");
    c.eq(sc.answer, want, "원하는 답");
    // 복제본의 반영 위치는 시간이 지나도 줄지 않는다
    const last = {};
    sc.reads.forEach((rd) => { const p = last[rd.replica]; c.ok(!p || (rd.applied.P1 >= p.P1 && rd.applied.P2 >= p.P2), "반영 위치는 앞으로만"); last[rd.replica] = rd.applied; });
    LBL.forEach((k) => { const j = judgeSpot(sc, k); c.eq(j.ok, k === want, "judgeSpot 판정"); c.ok(j.why.length > 20, "판정 이유"); });
    cnt[want] = (cnt[want] || 0) + 1;
  }
  // 손으로 만든 예
  const W = (id, who, part, lsn, t, dep = null) => ({ id, who, part, lsn, t, dep, what: "글" });
  c.eq(classifyReads({ writes: [W(0, "민지", "P1", 41, 1)], reads: [{ who: "민지", t: 2, replica: "R1", applied: { P1: 40, P2: 70 } }] }), ["ryw"], "손 예: 자기 쓰기 읽기");
  c.eq(classifyReads({ writes: [W(0, "민지", "P1", 41, 1)], reads: [{ who: "준호", t: 2, replica: "R1", applied: { P1: 41, P2: 70 } }, { who: "준호", t: 3, replica: "R2", applied: { P1: 40, P2: 70 } }] }), ["mono"], "손 예: 단조 읽기");
  c.eq(classifyReads({ writes: [W(0, "민지", "P1", 41, 1), W(1, "준호", "P2", 71, 2, 0)], reads: [{ who: "서연", t: 3, replica: "R1", applied: { P1: 40, P2: 71 } }] }), ["prefix"], "손 예: 일관된 접두사");
  c.eq(classifyReads({ writes: [W(0, "민지", "P1", 41, 1), W(1, "준호", "P1", 42, 2, 0)], reads: [{ who: "서연", t: 3, replica: "R1", applied: { P1: 42, P2: 70 } }] }), [], "손 예: 같은 파티션이면 접두사가 지켜진다");
}

/* 4. 펜싱 */
for (const pause of [50, 200, 300, 600, 1000, 1500]) for (const timeout of [50, 150, 300, 800, 1500]) for (const dead of [false, true]) for (const fencing of [false, true]) {
  const r = failoverRun({ fencing, pause, timeout, dead });
  c.eq(r.failover, dead || timeout < pause, "장애 조치는 타임아웃 < 멈춤일 때");
  c.eq(r.down, r.failover ? timeout : pause, "쓰기를 못 한 시간");
  if (fencing) { c.eq(r.stale, 0, "펜싱이면 낡은 쓰기 0"); const toks = r.ev.filter((e) => e.kind === "write" && e.ok).map((e) => e.tok); c.ok(toks.every((t, i) => !i || t >= toks[i - 1]), "받아들인 토큰은 줄지 않는다"); }
  if (!r.failover || dead) c.ok(r.stale === 0 && r.two === 0, "장애 조치가 없거나 A가 죽었으면 리더는 하나");
  if (r.failover && !dead && !fencing) c.ok(r.stale > 0 && r.two > 0, "펜싱이 없으면 깨어난 A의 쓰기가 받아들여진다");
  c.ok(r.ev.every((e, i) => !i || e.t >= r.ev[i - 1].t), "사건은 시간 순서");
}
{
  const r = failoverRun({ fencing: false, pause: 600, timeout: 300 }), f = failoverRun({ fencing: true, pause: 600, timeout: 300 });
  c.eq([r.two, r.stale, f.two, f.stale, f.rejected], [260, 7, 0, 0, 1], "기본 설정의 값");
}

/* 5. 마지막 쓰기 승리 */
for (let seed = 1; seed <= 40; seed++) for (const skew of [-500, 0, 200]) for (const delay of [0.25, 75]) {
  const r = lwwSim({ rate: 2 + (seed % 9), dur: 3000, delay, skew, seed });
  // 독립 확인: 최종 승자는 모든 쓰기 중 (타임스탬프, 지역)이 가장 큰 쓰기다
  const ws = r.writes.map((w) => ({ id: w.id, ts: w.t + (w.g === 1 ? skew : 0), g: w.g }));
  const top = ws.reduce((m, w) => (!m || w.ts > m.ts || (w.ts === m.ts && w.g > m.g) ? w : m), null);
  c.ok(r.same, "두 리더가 같은 값으로 수렴"); c.eq(r.winner, top ? top.id : -1, "LWW 승자 = 최대 타임스탬프");
  c.eq(r.lost, r.n - r.final, "잃은 수 = 누른 수 − 최종 값"); c.ok(r.final >= 1 || r.n === 0, "최종 값 ≥ 1");
}
{
  const d = lwwSim({ rate: 5, dur: 5000, delay: 75, skew: 0, seed: 1 }), near = lwwSim({ rate: 5, dur: 5000, delay: 0.25, skew: 0, seed: 1 });
  c.has(`누른 좋아요 ${d.n}개 가운데 ${d.lost}개가 조용히 사라진다`, "LWW 예"); c.eq(near.lost, 0, "같은 DC면 0개"); c.has("두 리더를 같은 데이터센터에 두면 0개다", "LWW 같은 DC");
  const z = lwwSim({ rate: 0, dur: 5000, delay: 75, skew: 0, seed: 1 }); c.eq([z.n, z.final, z.lost], [0, 0, 0], "쓰기가 없으면 0");
  // 시계가 1초 빠른 미국이 대부분 이긴다: 최종 값에 이른 사슬에서 미국 쓰기의 비율
  const sk = lwwSim({ rate: 5, dur: 5000, delay: 75, skew: 1000, seed: 1 });
  c.ok(sk.lost > d.lost && sk.localLost > 0, "시계 어긋남 1초면 더 많이 잃고, 자기 지역에서 바로 지는 쓰기도 생긴다");
  c.near(9.9 + 0.2, 10.1, 1e-9, "퀴즈 10.10초"); c.has("9.90 + 0.20 = 10.10초", "퀴즈 해설");
}

/* 6. 정족수 */
for (let n = 1; n <= 7; n++) for (let w = 1; w <= n; w++) for (let r = 1; r <= n; r++) c.near(staleTheory(n, w, r), binom(n - w, r) / binom(n, r), 1e-12, `이론 = C(n−w,r)/C(n,r) (${n},${w},${r})`);
c.near(staleTheory(3, 1, 1), 2 / 3, 1e-12, "2/3"); c.has("2/3, 곧 66.7%", "본문 2/3");
c.near(staleTheory(3, 2, 1), 1 / 3, 1e-12, "1/3"); c.near(staleTheory(5, 3, 2), 1 / 10, 1e-12, "1/10"); c.eq(staleTheory(3, 2, 2), 0, "n=3,w=2,r=2 → 0");
c.has("n = 3, w = 2, r = 1이면 1/3이고, n = 5, w = 3, r = 2이면 1/10이다", "본문 예");
c.near(staleTheory(5, 2, 2), 3 / 10, 1e-12, "그림 19-4 3/10"); c.has("C(3,2) / C(5,2) = 3/10", "그림 19-4");
c.near(staleTheory(5, 2, 3), 1 / 10, 1e-12, "퀴즈 1/10"); c.has("C(3,3)/C(5,3) = 1/10", "퀴즈 해설");
c.ok(c.html.includes("w + r = 6 &gt; 5") && c.html.includes("w + r = 4 ≤ 5"), "그림 19-4 제목");
for (const fault of ["none", "slow", "miss"]) for (const n of [3, 5]) for (let w = 1; w <= n; w++) for (let r = 1; r <= n; r++) for (const gap of [0, 1]) {
  const p = quorumSim({ n, w, r, gap, d: 0.5, trials: 1500, seed: 11 + w * 7 + r, fault });
  if (fault === "miss" && w === n) { c.eq(p, null, "놓친 복제본이 있으면 w = n 쓰기는 실패"); continue; }
  if (w + r > n) c.eq(p, 0, "w + r > n이면 오래된 읽기 0");
  else c.ok(p <= staleTheory(n, w, r) + 0.04, `시뮬레이션 ≤ 이론 상한 (${fault} ${n},${w},${r})`);
}
{
  const m = quorumSim({ n: 3, w: 1, r: 1, gap: 0, d: 0.5, trials: 8000, seed: 5, fault: "miss" });
  c.near(m, 1 / 3, 0.03, "놓친 복제본 하나: n=3,w=1,r=1이면 약 1/3");
  const s0 = quorumSim({ n: 3, w: 1, r: 1, gap: 0, d: 0.5, trials: 8000, seed: 5, fault: "slow" }), s1 = quorumSim({ n: 3, w: 1, r: 1, gap: 2, d: 0.5, trials: 8000, seed: 5, fault: "slow" });
  c.ok(s1 <= s0, "느린 복제본: 늦게 읽을수록 오래된 읽기가 준다");
}
c.has("그림 19-4.", "그림 번호");
c.done();
