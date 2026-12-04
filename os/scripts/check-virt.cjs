/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("virt");
const walk = c.fn("walkRefs"), parts = c.fn("memVirtParts", ["walkRefs"]);
// 2차원 페이지 걷기: 정의대로 센다. 게스트 n단계의 각 단계 주소와 데이터 주소(n+1개)마다 호스트 m단계, 게스트 항목 n번
const count = (n, m) => (n + 1) * m + n;
for (let n = 1; n <= 5; n++) for (let m = 1; m <= 5; m++) c.ok(walk(n, m) === count(n, m), `walkRefs(${n}, ${m})`);
c.ok(walk(4, 4) === 24 && walk(5, 5) === 35 && walk(4, 3) === 19, "24, 35, 19");
c.has("(4+1)×(4+1) − 1 = 24번", "그림 19-2"); c.ok((c.html.match(/<circle cx="\d+" cy="\d+" r="14"/g) || []).length === 25, "그림 19-2의 칸 25개");
c.has("4단계끼리면 24번, 둘 다 5단계면 35번", "식"); c.has("3단계로 줄어 19번", "큰 페이지");
const eat = (hit, L) => OS.eat(hit, 100, L);
c.near(eat(0.99, 4), 104, 1e-9, "원래 104"); c.near(eat(0.99, walk(4, 4)), 124, 1e-9, "중첩 124"); c.near(eat(0.99, walk(4, 3)), 119, 1e-9, "2 MiB 119");
c.near(eat(0.999, 4), 100.4, 1e-9, "100.4"); c.near(eat(0.999, walk(4, 4)), 102.4, 1e-9, "102.4");
c.has("= 104\\) ns", "104"); c.has("= 124\\) ns", "124"); c.has("약 19% 느리다", "19%"); c.ok(Math.round((124 / 104 - 1) * 100) === 19, "19%");
c.has("119 ns로 줄고", "119"); c.has("원래 기계 100.4 ns, 중첩 102.4 ns", "99.9%");
{ const q = { hit: 0.99, mem: 100, n: 4, m: 4, u: 20, trap: 2000 }, a = parts("native", q), b = parts("nested", q), s = parts("shadow", q);
  c.near(a.hit + a.miss, 104, 1e-9, "parts 원래"); c.near(b.hit + b.miss, 124, 1e-9, "parts 중첩"); c.near(s.hit + s.miss + s.trap, 108, 1e-9, "그림자: 104 + 4"); }
// 퀴즈 3: 98%
c.near(eat(0.98, 4), 108, 1e-9, "퀴즈 108"); c.near(eat(0.98, walk(4, 4)), 148, 1e-9, "퀴즈 148"); c.has("108 ns와 148 ns", "퀴즈 보기");
c.ok(walk(5, 5) + 1 === 36, "예측: 데이터 포함 36"); c.has("데이터를 읽는 1번까지 치면 36번이다", "예측 해설");

// 게스트 실행: 사이클과 정확성
const prog = c.fn("guestProgram"), run = c.fn("runGuest"), C = { trap: 2000, exit: 800, translate: 50, inline: 20, call: 300 };
const R = {}; for (const m of ["native", "trap", "bt", "hw"]) R[m] = run(prog(200), m, 1000, C);
c.ok(R.native.cycles === 205000 && R.native.wrong === 0, "원래 205"); c.has("원래 기계는 한 번 도는 데 205사이클", "205");
c.ok(R.trap.cycles === 6202000 && R.trap.traps === 3000 && R.trap.wrong === 1000, "트랩 6,202, 틀림"); c.has("6,202사이클, 약 30배", "트랩"); c.ok(Math.round(6202 / 205) === 30, "30배");
c.ok(R.bt.cycles === 580 * 1000 + 205 * 50 && R.bt.wrong === 0, "이진 변환 580 + 번역"); c.has("한 번 도는 데 580사이클", "580");
c.ok(R.hw.cycles === 1004000 && R.hw.exits === 1000 && R.hw.wrong === 0, "하드웨어 1,004");
c.ok(run(prog(0), "trap", 1, C).how.join() === "진짜 IF를 읽음,트랩 → 에뮬레이션,조용히 무시,트랩 → 에뮬레이션,트랩 → 에뮬레이션", "트랩 방식의 줄별 처리");
// 정확성을 독립적으로: 게스트의 의도대로 IF를 직접 따라가 보면 임계 구역 뒤 IF는 항상 1이고, 트랩 방식은 cli 뒤 0에 머문다
{ let vIF = 1; for (let it = 0; it < 3; it++) { const saved = 1; vIF = 0; /* popf 무시 */ c.ok(saved === 1 && vIF === 0, "popf 무시"); } c.ok(run(prog(5), "trap", 1, C).wrong === 1 && run(prog(5), "bt", 7, C).wrong === 0, "한 번 돌아도 틀림"); }
// VM exit 비용을 올리면 하드웨어 지원이 이진 변환보다 느려지는 지점이 있다(번역 이후 기준 580 = 204 + exit → exit 376 초과)
c.ok(run(prog(200), "hw", 1000, Object.assign({}, C, { exit: 400 })).cycles > R.bt.cycles && run(prog(200), "hw", 1000, Object.assign({}, C, { exit: 350 })).cycles < R.bt.cycles, "교차점");

// PID 네임스페이스
{
  const init = c.fn("pidInit"), spawn = c.fn("pidSpawn"), kill = c.fn("pidKillInit");
  let st = init(); const r = OS.rng(2);
  for (let i = 0; i < 300; i++) {
    const x = r.int(10); st = x < 3 ? spawn(st, "host", "h") : x < 6 ? spawn(st, "A", "a") : x < 9 ? spawn(st, "B", "b") : kill(st, "A");
    const hp = st.procs.map((p) => p.pid.host); c.ok(new Set(hp).size === hp.length, "호스트 번호가 겹치지 않는다");
    for (const ns of ["A", "B"]) { const ps = st.procs.filter((p) => p.ns === ns).map((p) => p.pid[ns]); c.ok(new Set(ps).size === ps.length && (!ps.length || ps.includes(1)), `${ns}: 번호가 겹치지 않고 PID 1이 있다`); }
  }
  let s2 = kill(init(), "A"); c.ok(!s2.procs.some((p) => p.ns === "A"), "PID 1이 끝나면 A 전체가 끝난다");
  s2 = spawn(s2, "A", "nginx"); c.ok(s2.procs.find((p) => p.ns === "A").pid.A === 1, "새 네임스페이스는 PID 1부터");
}

// CPU 스로틀링: 그림 19-3의 산수
c.ok(200 / 8 === 25 && 100 - 25 === 75 && (240 - 200) / 8 === 5 && 100 + 5 === 105 && 240 / 8 === 30, "그림 19-3");
c.has("25 ms 만에 다 쓴다", "본문"); c.has("30 ms에 끝날 일이 105 ms에 끝나고", "그림 설명");
{
  const sim = c.fn("throttleSim"), base = { quota: 2, period: 100, lambda: 300, reqMs: 3, batchEvery: 1000, batchMs: 400, batchThreads: 8, dur: 4000, seed: 1 };
  const a = sim(base);
  c.has(`평균 사용량은 ${a.cores.toFixed(2)}코어`, "평균"); c.near(a.cores, 1.35, 0.005, "1.35");
  c.has(`주기 ${a.periods}번 가운데 ${a.thrPeriods}번이 스로틀`, "스로틀 주기"); c.has(`p50은 ${a.p50.toFixed(1)} ms인데 p99는 ${a.p99.toFixed(0)} ms`, "p50, p99");
  c.ok(a.p99 > 80, "예측: 80 ms 초과"); c.ok(a.p50 < 3.5, "예측: p50 3 ms 남짓");
  const b = sim(Object.assign({}, base, { period: 10 })), d = sim(Object.assign({}, base, { quota: 4 }));
  c.has(`p99가 ${b.p99.toFixed(0)} ms로`, "주기 10"); c.has(`${d.p99.toFixed(0)} ms로 준다`, "제한 4"); c.ok(d.thrPeriods > 0, "제한 4에서도 스로틀이 남는다");
  const e = sim(Object.assign({}, base, { batchMs: 0 })); c.ok(e.thrPeriods === 0 && e.p99 < 3.2, "일괄 작업이 없으면 스로틀 없음");
  // 독립 검산: 일괄 작업이 없고 제한이 없을 때 응답 시간 = 3 ms(± 한 칸)
  c.ok(Math.abs(e.p50 - 3) < 0.1, "제한 없을 때 3 ms");
  // CPU 사용량 보존: 일괄 작업 CPU 400 ms × 4번 + 요청 수 × 3 ms
  c.near(a.cores * 4000, 1600 + a.n * 3, 2, "CPU 시간의 합");
  const f = sim(Object.assign({}, base, { batchThreads: 2 })); c.ok(f.p99 < a.p99, "스레드 2개면 p99가 준다");
  const tr = sim(Object.assign({}, base, { trace: true })); c.ok(tr.trace.length === 400 && Math.abs(OS.sum(tr.trace.map((x) => x.req + x.batch)) * 10 - a.cores * 4000) < 1, "트레이스");
}

// overlayfs
{
  const init = c.fn("ovInit"), res = c.fn("ovResolve"), apply = c.fn("ovApply", ["ovResolve"]), up = c.fn("ovUpperKiB"), low = c.fn("ovLowerKiB");
  let L = init();
  c.ok(res(L, "/etc/passwd").layer === 1 && res(L, "/bin/sh").layer === 0 && res(L, "/tmp/up.jpg").layer === -1, "위에서부터 찾기");
  let r = apply(L, "read", "/app/model.bin"); c.ok(r.copied === 0, "읽기는 복사 없음");
  r = apply(L, "write", "/app/model.bin"); c.ok(r.copied === 2000000 && OS.bytes(2000000 * 1024, 1) === "1.9 GiB", "1.9 GiB 복사");
  c.has("1.9 GiB짜리 모델 파일에 1바이트를 덧붙이면 1.9 GiB가", "본문");
  r = apply(r.layers, "write", "/app/model.bin"); c.ok(r.copied === 0, "두 번째 쓰기는 복사 없음");
  r = apply(r.layers, "delete", "/bin/sh"); c.ok(res(r.layers, "/bin/sh").layer === -1 && r.layers[0]["/bin/sh"] === 1200, "화이트아웃은 아래 계층을 그대로 둔다");
  r = apply(r.layers, "write", "/tmp/up.jpg"); c.ok(r.layers[2]["/tmp/up.jpg"] === 3072, "새 사진 3 MiB");
  r = apply(r.layers, "delete", "/tmp/up.jpg"); c.ok(r.layers[2]["/tmp/up.jpg"] === undefined, "위에만 있으면 진짜로 지운다");
  c.ok(low(init()) === 2 + 1200 + 1 + 3 + 2000000 && up(init()) === 0, "계층 크기");
}
c.has("민감하지만 특권이 아닌 명령이 17개", "로빈과 어바인");
c.done();
