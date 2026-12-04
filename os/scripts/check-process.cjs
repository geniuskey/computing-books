/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("process");
const MiB = 1048576, KiB = 1024;

// 주소 공간: 사용자 공간 2^47 = 128 TiB, 스택 한도와 재귀 깊이
c.ok(OS.bytes(2 ** 47) === "128 TiB", "128 TiB"); c.has("128 TiB", "그림 3-1");
const sd = c.fn("stackDepth");
c.ok(sd(8192, 1024, 8 * MiB).max === 8192 && !sd(8192, 1024, 8 * MiB).overflow && sd(8193, 1024, 8 * MiB).overflow, "8 MiB ÷ 1 KiB");
c.has(`8 MiB ÷ 1 KiB = ${(8 * MiB / KiB).toLocaleString("en-US")}단계`, "본문 8,192");
c.has(`${(8 * MiB / 64).toLocaleString("en-US")}단계까지 간다`, "64바이트 프레임"); c.has(`${8 * MiB / 16384}단계에서 끝난다`, "16 KiB 프레임");
c.has("ulimit -s가 8192", "ulimit");
{ // 시뮬레이터 안내: 8,000단계는 살고 16,000단계는 넘친다(프레임 1 KiB, 한도 8 MiB). 64 MiB면 산다
  c.ok(!sd(8000, 1024, 8 * MiB).overflow && sd(16000, 1024, 8 * MiB).overflow && !sd(16000, 1024, 64 * MiB).overflow, "시뮬레이터 안내");
}

// 상태 시뮬레이션: 독립적인 불변식으로 확인한다
{
  const st = c.fn("stateSim"), sp = c.fn("stProcs");
  for (let seed = 1; seed <= 60; seed++) for (const w of [2, 12, 30]) for (const q of [2, 5, 10, Infinity]) {
    const P = sp(seed, w), r = st(P, q), cpu = P.map((b) => b.filter((_, i) => i % 2 === 0).reduce((a, v) => a + v, 0));
    // 프로세스마다 실행 구간의 합 = CPU 버스트의 합, 대기 구간의 합 = I/O의 합
    r.seg.forEach((segs, i) => {
      const sum = (s) => segs.filter((g) => g.s === s).reduce((a, g) => a + g.b - g.a, 0);
      c.ok(Math.abs(sum("run") - cpu[i]) < 1e-9, "실행 시간의 합");
      c.ok(Math.abs(sum("blocked") - P[i].filter((_, j) => j % 2).reduce((a, v) => a + v, 0)) < 1e-9, "대기 시간의 합");
      segs.forEach((g, j) => { c.ok(g.b > g.a, "길이가 양수"); if (j) c.ok(Math.abs(g.a - segs[j - 1].b) < 1e-9 && g.s !== segs[j - 1].s, "구간이 이어지고 상태가 바뀐다"); });
      c.ok(segs[0].a === 0, "0에서 시작");
    });
    // 어느 순간에도 실행 중인 프로세스는 하나 이하, CPU가 쉬면 준비 중인 프로세스가 없다
    const runs = r.seg.flatMap((s) => s.filter((g) => g.s === "run")).sort((a, b) => a.a - b.a);
    runs.forEach((g, j) => { if (j) c.ok(g.a >= runs[j - 1].b - 1e-9, "실행 구간이 겹치지 않는다"); });
    c.ok(Math.abs(r.busy - cpu.reduce((a, v) => a + v, 0)) < 1e-9, "busy");
    if (q === Infinity) r.seg.forEach((segs) => c.ok(segs.filter((g) => g.s === "run").length === (segs.filter((g) => g.s === "blocked").length + 1), "슬라이스가 없으면 버스트마다 한 번에 달린다"));
    for (let j = 1; j < runs.length; j++) if (runs[j].a > runs[j - 1].b + 1e-9) { const t = (runs[j - 1].b + runs[j].a) / 2; c.ok(!r.seg.some((s) => s.some((g) => g.s === "ready" && g.a <= t && g.b >= t)), "일이 있는데 쉬지 않는다"); }
  }
  // 손으로 푼 작은 예: A = [4], B = [2], q = 2 → A0-2, B2-4, A4-6, 문맥 교환 2번
  const r = st([[4], [2]], 2);
  c.eq(r.seg[0].map((g) => [g.s, g.a, g.b]), [["run", 0, 2], ["ready", 2, 4], ["run", 4, 6]], "손으로 푼 예 A");
  c.ok(r.switches === 2 && r.end === 6, "손으로 푼 예 전환");
}

// 문맥 교환: 저장하면 언제나 15와 16, 저장하지 않으면 간격 3에서 둘 다 54, 간격 16에서 A만 맞는다
{
  const run = c.fn("ctxRun");
  for (let k = 1; k <= 16; k++) { const r = run(k, true, 400); c.ok(r.finished && r.res.A === 15 && r.res.B === 16, `저장하면 정답 k=${k}`); }
  c.ok(1 + 2 + 3 + 4 + 5 === 15 && 2 ** 4 === 16, "정답");
  const b3 = run(3, false, 400); c.ok(b3.finished && b3.res.A === 54 && b3.res.B === 54, "간격 3, 저장 안 함"); c.has("A와 B가 둘 다 54를 남기고", "예측 해설");
  const b16 = run(16, false, 400); c.ok(b16.res.A === 15 && b16.res.B !== 16, "간격 16: A만 맞는다");
  let wrong = 0; for (let k = 1; k <= 15; k++) { const r = run(k, false, 400); if (r.res.A !== 15 && r.res.B !== 16) wrong++; } c.ok(wrong === 15, "간격 1~15에서는 둘 다 틀린다");
}

// fork
{
  const f = c.fn("forkRun");
  for (let n = 1; n <= 6; n++) {
    const a = f("loop", n, false), b = f("loop", n, true);
    c.ok(a.procs.length === 2 ** n && b.procs.length === 2 ** n, `반복 fork 2^${n}`);
    c.ok(a.out === 2 ** (n + 1) - 2 && b.out === n * 2 ** n, `출력 줄 수 n=${n}`);
    // 독립 검사: 프로세스를 하나씩 세대별로 펼치며 센다(각 프로세스는 (시작 반복, 버퍼 줄 수)를 가진다)
    let live = [[0, 0]], term = 0, pipe = 0;
    for (let i = 0; i < n; i++) { live = live.flatMap(([s, buf]) => [[s, buf], [i, buf]]).map(([s, buf]) => [s, buf + 1]); term += live.length; }
    pipe = live.reduce((a, [, buf]) => a + buf, 0);
    c.ok(term === a.out && pipe === b.out, `세대별로 센 값 n=${n}`);
    c.ok(f("fan", n, true).procs.length === n + 1 && f("chain", n, false).procs.length === n + 1, `부채꼴·사슬 n=${n}`);
    const ch = f("chain", n, false), dep = {}; ch.procs.forEach((p) => { dep[p.id] = p.parent ? dep[p.parent] + 1 : 0; }); c.ok(Math.max(...Object.values(dep)) === n, "사슬의 깊이");
    const fa = f("fan", n, false); c.ok(fa.procs.every((p) => p.parent <= 1) && fa.out === n + 1, "부채꼴");
  }
  c.ok(f("andor", 3, false).procs.length === 5, "&& || 다섯 개");
  { // && || 를 정의대로: fork 결과(부모 true, 자식 false)의 모든 경우를 펼친다
    const runExpr = () => { const procs = [];
      // 각 프로세스의 실행 경로를 재귀로: e1 && e2 || e3
      const go = (stage) => { // stage 0: fork1부터
        if (stage === 0) { go(1); go(2); return; }            // fork1: 부모(true) → fork2로, 자식(false) → fork3으로
        if (stage === 1) { procs.push("p"); go(3); return; }   // fork2: 부모(true) → 끝, 자식(false) → fork3
        if (stage === 2 || stage === 3) { procs.push("a", "b"); return; } // fork3: 부모와 자식 모두 끝
      };
      go(0); return procs.length; };
    c.ok(runExpr() === 5, "&& || 펼치기");
  }
  c.has("2 + 4 + 8 = 14줄", "터미널 14"); c.has("8 × 3 = 24줄", "파이프 24"); c.has("2 + 4 = 6줄", "퀴즈 6"); c.has("4 × 2 = 8줄", "퀴즈 8");
  c.ok(f("loop", 3, false).out === 14 && f("loop", 3, true).out === 24 && f("loop", 2, true).out === 8 && f("loop", 2, false).out === 6, "본문 숫자");
  c.has("n = 3이면 프로세스 8개, 터미널 14줄, 파이프 24줄", "공식 설명"); c.ok(f("loop", 1, true).out === f("loop", 1, false).out, "n = 1이면 같다");
  c.has("n = 6이면 64개다", "64개");
}

// 좀비
{
  const z = c.fn("zombieSim");
  c.has(`32,768 ÷ 50 ≈ ${Math.round(32768 / 50)}초`, "655초");
  c.ok(Math.round((32768 - 300) / 50 / 60) === 11 && Math.round(32768 / 50 / 60) === 11, "약 11분");
  const none = z(50, 1, "none", 60, 0.25);
  c.ok(none.zom.at(-1) === Math.floor(59 * 50) + 1, "60초 뒤 좀비 = 59초까지 시작한 자식");
  for (let i = 1; i < none.zom.length; i++) c.ok(none.zom[i] >= none.zom[i - 1], "회수하지 않으면 늘기만 한다");
  c.ok(OS.max(z(50, 1, "sigchld", 60, 0.25).zom) === 0, "SIGCHLD면 좀비 0");
  const poll = z(50, 1, "poll", 60, 0.25); c.ok(OS.max(poll.zom) <= 10 * 50 && poll.zom[poll.ts.indexOf(30)] === 0, "10초마다 회수");
  const orph = z(50, 1, "orphan", 60, 0.25), i30 = orph.ts.indexOf(30);
  c.ok(orph.zom[i30 - 1] > 0 && orph.zom.slice(i30).every((v) => v === 0) && orph.run.at(-1) === 0, "부모가 죽으면 init이 회수");
  // 독립 검사: 시각 t의 좀비 수를 닫힌 식으로(회수하지 않음): t − dur 이하에 시작한 자식의 수
  for (const [r, d] of [[10, 0.5], [37, 2], [100, 5]]) { const o = z(r, d, "none", 60, 0.25); o.ts.forEach((t, i) => { const want = t - d < 0 ? 0 : Math.floor((t - d) * r + 1e-9) + 1; c.ok(o.zom[i] === Math.min(want, o.kids), `닫힌 식 r=${r}`); }); }
}
// 종료 코드
c.ok(128 + 9 === 137, "137"); c.has("137(= 128 + 9)", "137");
c.done();
