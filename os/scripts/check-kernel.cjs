/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("kernel");
const n0 = (v) => Math.round(v).toLocaleString("en-US");

// 시스템 콜 따라가기: 결과와 모드 전환 횟수
{
  const ps = c.fn("pathSteps");
  const sw = (p) => { let s = 0; for (let i = 1; i < p.steps.length; i++) if (p.steps[i].lane !== p.steps[i - 1].lane) s++; return s; };
  const want = { ok: [6, "6바이트 씀"], badfd: [-9, "−1, errno = EBADF"], badptr: [-14, "−1, errno = EFAULT"], getpid: [4242, "PID 4242"] };
  for (const [sc, [ret, res]] of Object.entries(want)) {
    const p = ps(sc);
    c.ok(p.ret === ret && p.result === res, `${sc} 결과`);
    c.ok(sw(p) === 2, `${sc}: 들어갈 때와 나올 때 두 번`);
    c.ok(p.steps[0].lane === "user" && p.steps[p.steps.length - 1].lane === "user", `${sc}: 사용자 모드로 돌아온다`);
    c.ok(p.steps[p.steps.length - 1].regs.rax === ret, `${sc}: 마지막 rax`);
  }
  // 레지스터 규약: rax = 번호
  c.ok(ps("ok").steps[1].regs.rax === 1 && ps("getpid").steps[1].regs.rax === 39 && ps("ok").steps[1].regs.rdx === 6, "rax = 번호, rdx = 바이트 수");
  const h = ps("hlt");
  c.ok(h.result === "SIGSEGV로 종료" && sw(h) === 1 && h.steps[h.steps.length - 1].lane === "kernel", "hlt: 커널로 들어가 돌아오지 않는다");
  // 가정한 주소 공간을 독립적으로 확인: 버퍼는 스택 안, NULL은 어느 영역에도 없다
  const stack = [0x7ffd5e8a2000, 0x7ffd5e8c3000], code = [0x400000, 0x403000], BUF = 0x7ffd5e8c1a40;
  c.ok(BUF >= stack[0] && BUF + 6 <= stack[1], "버퍼는 스택 안");
  c.ok(!(0 >= code[0] && 6 <= code[1]) && !(0 >= stack[0] && 6 <= stack[1]), "NULL은 매핑되지 않음");
  c.has("read가 0번, write가 1번, getpid가 39번", "시스템 콜 번호");
  c.has("−9(EBADF)", "EBADF"); c.has("−14(EFAULT)", "EFAULT"); c.has("−4095에서 −1 사이", "오류 범위");
  c.has("일반 보호 예외(13번)", "13번"); c.has("0번은 나누기 오류, 13번은 일반 보호 예외, 14번은 페이지 폴트", "IDT 번호");
  c.has("fd 0~3", "열린 fd"); c.has("시스템 콜 한 번은 들어갈 때와 나올 때 두 번 바뀐다", "전환 두 번");
}

// 시스템 콜 비용과 버퍼링
{
  const wc = c.fn("writeCost"), N = 2 ** 20, o = 200e-9, cc = 0.1e-9;
  // 정의대로 다시 계산: 한 번씩 부르며 더한다
  const slow = (N, B, o, c) => { let left = N, calls = 0, t = 0; while (left > 0) { const k = Math.min(B, left); calls++; t += o + k * c; left -= k; } return { calls, time: t }; };
  for (const [n, B] of [[1000, 1], [1000, 7], [1000, 1000], [1000, 4096], [5000, 333], [2 ** 16, 4096]]) { const a = wc(n, B, o, cc), b = slow(n, B, o, cc); c.ok(a.calls === b.calls && Math.abs(a.time - b.time) < 1e-15, `writeCost 정의대로 ${n}/${B}`); }
  const ms = (s) => s * 1e3;
  const rows = [[1, "1바이트"], [4096, "4 KiB"], [65536, "64 KiB"]].map(([B, lab]) => {
    const r = wc(N, B, o, cc), fixed = ms(r.calls * o), copy = ms(N * cc), tot = ms(r.time);
    const d = B === 1 ? 1 : 3;
    c.has(`${lab} ${n0(r.calls)}번 ${fixed.toFixed(d)} ms ${copy.toFixed(3)} ms ${tot.toFixed(d)} ms`, `표 ${lab}`);
    return r;
  });
  c.ok(rows[0].calls === 1048576 && rows[1].calls === 256 && rows[2].calls === 16, "호출 횟수");
  c.has(`시간의 ${(rows[0].frac * 100).toFixed(2)}%를`, "고정 비용 비율");
  const r1 = rows[0].time / rows[1].time; c.near(r1, 1340, 10, "약 1,340배"); c.has("약 1,340배 빨라진다", "본문 1,340배");
  c.has(`겨우 ${(rows[1].time / rows[2].time).toFixed(2)}배`, "1.44배");
  c.ok(rows[1].calls * o < N * cc, "4 KiB에서 이미 고정 비용 < 복사 비용");
  // 예측해 보기
  c.has("약 4,096배", "오답 보기"); c.ok(4096 / 1 === rows[0].calls / rows[1].calls, "횟수 비율 4,096");
  c.has(`209.8 ÷ 0.156 ≈ 1,340배`, "해설"); c.near(209.8 / 0.156, 1340, 10, "해설 나눗셈");
  { const share = (N * cc) / rows[1].time; c.ok(share > 0.64 && share < 0.69, "3분의 2가 복사"); }
  // 곡선이 평평해지는 지점
  c.near(o / cc, 2000, 1e-6, "o ÷ c"); c.has("200 ns ÷ 0.1 ns = 2,000바이트", "2,000바이트");
  c.near(wc(2 ** 20, 2000, o, cc).frac, 0.5, 0.01, "B = o/c에서 반반");
  { let prev = Infinity; for (let v = 0; v <= 20; v++) { const t = wc(N, 2 ** v, o, cc).time; c.ok(t <= prev, "B가 클수록 빠르다"); prev = t; } }
  // 시뮬레이터 범위: N을 바꾸면 곡선이 위아래로만 움직인다(2의 거듭제곱 B에서 정확히 비례)
  for (const v of [0, 6, 12, 20]) c.near(wc(2 ** 26, 2 ** v, o, cc).time / wc(2 ** 20, 2 ** v, o, cc).time, 64, 1e-9, "N에 비례");
  // 퀴즈 4
  c.ok(2 ** 30 / 2 ** 16 === 16384, "16,384번"); c.has("시스템 콜은 16,384번이다", "퀴즈 4");
  { const fixed = 16384 * 300e-9, copy = 2 ** 30 * cc; c.ok(fixed > 1e-3 && fixed < 1e-2 && copy > 0.09 && copy < 0.12, "몇 ms vs 약 0.1초"); }
}

// 타이머 인터럽트
{
  const ts = c.fn("timerSim"), H = 600;
  const presses = OS.range(6, (k) => 5 + 100 * k);
  // 협력형 + 무한 반복문
  {
    const r = ts({ mode: "coop", T: 4, yieldEvery: 20, bug: true, horizon: H }), first = r.run.indexOf("C");
    c.eq(r.pressAt, presses, "키 입력 시각");
    c.ok(first === 164, "C가 164 ms에 CPU를 받는다"); c.has("164 ms에 B가 양보한 뒤 C가 CPU를 받고", "본문 164 ms");
    c.ok(r.run[first - 1] === "B", "B가 양보한 직후");
    c.ok(r.run.slice(first).every((x) => x === "C"), "그 뒤로 C만 실행");
    c.ok(r.pending === 4 && r.resp.length === 2, "남은 키 4개는 영영 처리되지 않는다");
  }
  // 선점형: C가 있어도 틱 몇 번 안에 응답한다
  for (let T = 1; T <= 20; T++) {
    const r = ts({ mode: "preempt", T, yieldEvery: 20, bug: true, horizon: H });
    c.ok(r.pending === 0 && r.resp.length === 6, `선점형 T=${T}: 모두 응답`);
    // 앞의 두 프로그램이 한 틱씩 + 지금 틱의 나머지, A의 2 ms가 틱 경계에 걸리면 한 바퀴 더: 5T + 2 이하
    c.ok(OS.max(r.resp) <= 5 * T + 2, `선점형 T=${T}: 틱 몇 번 안에`);
    c.ok(r.share.C > 0.3, "C도 CPU를 받는다");
  }
  { const m = (T) => OS.mean(ts({ mode: "preempt", T, yieldEvery: 20, bug: true, horizon: H }).resp); c.ok(m(1) < m(4) && m(4) < m(20), "틱이 길수록 응답이 느리다"); }
  // 협력형, 버그 없음: 첫 키의 응답은 B가 다음에 양보하는 시각으로 정해진다(손으로 푼 식)
  for (let y = 1; y <= 50; y++) {
    const r = ts({ mode: "coop", T: 4, yieldEvery: y, bug: false, horizon: H });
    c.ok(r.resp[0] === Math.ceil(6 / y) * y - 3, `협력형 첫 응답 y=${y}`);
    c.ok(r.pending === 0, "버그가 없으면 결국 모두 응답");
  }
  // 일이 늘 있으므로 CPU는 쉬지 않는다. A는 키마다 2 ms
  for (const o of [{ mode: "coop", bug: true }, { mode: "preempt", bug: true }, { mode: "coop", bug: false }]) {
    const r = ts(Object.assign({ T: 4, yieldEvery: 20, horizon: H }, o));
    c.ok(r.run.every((x) => x !== null), "CPU가 쉬지 않는다");
    c.near(r.share.A + r.share.B + r.share.C, 1, 1e-12, "몫의 합");
    c.near(r.share.A * H, 2 * r.resp.length, 1e-9, "A는 키마다 2 ms");
  }
  c.has("키는 5 ms부터 100 ms마다 눌린다", "가정"); c.has("키마다 CPU 2 ms", "범례");
}

// 부팅
{
  const bu = c.fn("bootUnits"), bp = c.fn("bootPlan"), f1 = (v) => v.toFixed(1);
  // 독립 계산: 가장 긴 경로(재귀), 하나씩 차례로는 단순 합
  const longest = (units) => { const by = Object.fromEntries(units.map((u) => [u.id, u])), memo = {}; const ef = (id) => memo[id] ?? (memo[id] = by[id].dur + Math.max(0, ...by[id].deps.map(ef))); return Math.max(...units.map((u) => ef(u.id))); };
  for (let db = 0.5; db <= 8; db += 0.5) for (let net = 0.5; net <= 8; net += 0.5) for (const ssh of [0.1, 0.5, 3]) {
    const u = bu(db, net, ssh);
    c.ok(Math.abs(bp(u, true).total - longest(u)) < 1e-9, "병렬 = 가장 긴 경로");
    c.ok(Math.abs(bp(u, false).total - OS.sum(u.map((x) => x.dur))) < 1e-9, "차례로 = 합");
    const p = bp(u, true); c.near(OS.sum(p.chain.map((id) => u.find((x) => x.id === id).dur)), p.total, 1e-9, "결정 경로의 합 = 전체");
  }
  const u = bu(4, 3, 0.5), par = bp(u, true), ser = bp(u, false);
  c.near(par.end.initrd, 10.5, 1e-9, "10.5초"); c.near(par.total, 16.8, 1e-9, "16.8초"); c.near(ser.total, 22.5, 1e-9, "22.5초");
  c.near(par.total - par.end.initrd, 6.3, 1e-9, "6.3초"); c.near(ser.total - ser.end.initrd, 12.0, 1e-9, "12.0초");
  c.has(`펌웨어부터 initramfs까지 ${f1(par.end.initrd)}초는 어느 쪽이든 같고, 사용자 공간만 ${f1(ser.total - ser.end.initrd)}초에서 ${f1(par.total - par.end.initrd)}초로`, "본문");
  c.eq(par.chain, ["fw", "loader", "kernel", "initrd", "mount", "db", "web"], "결정 경로");
  c.has(`sshd는 네트워크가 준비된 ${f1(par.start.sshd)}초에 시작해 ${f1(par.end.sshd)}초에 끝나고`, "sshd"); c.has(`${f1(par.end.web)}초에 준비된다`, "웹 서버");
  c.ok(par.end.web === par.total, "웹 서버가 마지막");
  c.has("(펌웨어 → … → 마운트 → 데이터베이스 → 웹 서버)", "경로 설명");
  c.near(bp(bu(4, 3, 0.1), true).total, par.total, 1e-12, "sshd를 줄여도 그대로");
  { const p2 = bp(bu(2, 3, 0.5), true); c.near(par.total - p2.total, 1, 1e-9, "DB 2초 줄이면 1초만"); c.ok(p2.chain.includes("net") && !p2.chain.includes("db"), "이번에는 네트워크가 결정 경로"); }
  c.has("부팅은 2초가 아니라 1초만 빨라진다", "본문 1초");
  const kd = (id) => u.find((x) => x.id === id).dur.toFixed(3);
  c.has(`Startup finished in ${kd("fw")}s (firmware) + ${kd("loader")}s (loader) + ${kd("kernel")}s (kernel) + ${kd("initrd")}s (initrd) + ${(par.total - par.end.initrd).toFixed(3)}s (userspace) = ${par.total.toFixed(3)}s`, "systemd-analyze");
}

// 그림 2-4: 요청 경로의 모형
{
  const hops = [["app", "fs"], ["fs", "drv"], ["drv", "fs"], ["fs", "app"]];
  c.ok(hops.length === 4 && hops.every(([a, b]) => a !== b), "IPC 4번, 매번 다른 주소 공간");
  c.has("요청 2번 + 응답 2번 = IPC 메시지 4번", "그림"); c.has(`모드 전환 ${hops.length * 2}번, 주소 공간 전환 ${hops.length}번`, "그림 전환 수");
  c.has("시스템 콜 한 번(모드 전환 2번)", "모놀리식");
}
c.done();
