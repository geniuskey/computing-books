/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* js/os.js를 교과서의 잘 알려진 예제와 독립적인 계산(전수 탐색, 시뮬레이션)으로 확인한다. */
const assert = require("node:assert/strict");
const OS = require("./lib/os.cjs");
let n = 0;
const ok = (c, m) => { assert(c, m); n++; };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} ≠ ${b}`);

// 스케줄링: 도착 시각이 모두 0인 세 작업(24, 3, 3)
const P = [{ id: "P1", burst: 24 }, { id: "P2", burst: 3 }, { id: "P3", burst: 3 }];
near(OS.schedule(P, "fcfs").avg.wait, 17, 1e-12, "FCFS 평균 대기 17");
near(OS.schedule(P, "sjf").avg.wait, 3, 1e-12, "SJF 평균 대기 3");
near(OS.schedule(P, "rr", { quantum: 4 }).avg.wait, 17 / 3, 1e-12, "RR(q=4) 평균 대기 17/3");
const P2 = [{ id: "P1", arrive: 0, burst: 8 }, { id: "P2", arrive: 1, burst: 4 }, { id: "P3", arrive: 2, burst: 9 }, { id: "P4", arrive: 3, burst: 5 }];
near(OS.schedule(P2, "srtf").avg.wait, 6.5, 1e-12, "SRTF 평균 대기 6.5");
ok(OS.schedule(P2, "srtf").timeline.map((s) => s.id).join("") === "P1P2P4P1P3", "SRTF 순서");
const P3 = [{ id: "P1", burst: 10, prio: 3 }, { id: "P2", burst: 1, prio: 1 }, { id: "P3", burst: 2, prio: 4 }, { id: "P4", burst: 1, prio: 5 }, { id: "P5", burst: 5, prio: 2 }];
near(OS.schedule(P3, "prio").avg.wait, 8.2, 1e-12, "우선순위 평균 대기 8.2");
{ // 무작위 작업에서 공통 성질: 모든 정책이 일을 보존하고, SRTF가 평균 반환 시간을 최소로 만든다
  const r = OS.rng(5);
  for (let s = 0; s < 300; s++) {
    const jobs = OS.range(2 + r.int(6), () => ({ arrive: r.int(12), burst: 1 + r.int(9), prio: r.int(4) }));
    const total = OS.sum(jobs.map((j) => j.burst));
    const res = {};
    for (const p of ["fcfs", "sjf", "srtf", "rr", "prio", "pprio"]) {
      const o = OS.schedule(jobs, p, { quantum: 1 + r.int(4) }); res[p] = o;
      const run = OS.sum(o.timeline.filter((x) => x.id != null && x.id !== "cs").map((x) => x.end - x.start));
      near(run, total, 1e-9, `${p}: 실행 시간의 합`);
      o.jobs.forEach((j) => ok(j.wait >= -1e-9 && j.response >= -1e-9 && j.response <= j.wait + 1e-9, `${p}: 대기·응답 시간`));
      // 일을 미루지 않는다: 준비된 작업이 있으면 CPU가 쉬지 않는다
      o.timeline.filter((x) => x.id == null).forEach((x) => ok(!jobs.some((j) => j.arrive < x.end - 1e-9 && o.jobs.find((q) => q.arrive === j.arrive && q.burst === j.burst).finish > x.start + 1e-9 && j.arrive <= x.start + 1e-9), `${p}: 일이 있는데 쉬었다`));
    }
    ok(res.srtf.avg.turnaround <= Math.min(res.fcfs.avg.turnaround, res.sjf.avg.turnaround, res.rr.avg.turnaround) + 1e-9, "SRTF가 평균 반환 시간 최소");
  }
  const cs = OS.schedule(P, "rr", { quantum: 4, switchCost: 1 });
  ok(cs.switches === 3 && cs.end === 33 && cs.timeline.filter((x) => x.id === "cs").length === 3, "문맥 교환 비용");
}

// 페이지 교체: 잘 알려진 참조열
const refs = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];
ok(OS.pageReplace(refs, 3, "fifo").faults === 15, "FIFO 15");
ok(OS.pageReplace(refs, 3, "lru").faults === 12, "LRU 12");
ok(OS.pageReplace(refs, 3, "opt").faults === 9, "OPT 9");
const belady = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
ok(OS.pageReplace(belady, 3, "fifo").faults === 9 && OS.pageReplace(belady, 4, "fifo").faults === 10, "벨라디의 모순");
{ // OPT는 최적이고 LRU는 스택 알고리즘이다(프레임이 늘면 폴트가 늘지 않는다)
  const r = OS.rng(9);
  for (let s = 0; s < 300; s++) {
    const R = OS.range(8 + r.int(20), () => r.int(6));
    for (let f = 1; f <= 5; f++) {
      const o = OS.pageReplace(R, f, "opt").faults;
      for (const p of ["fifo", "lru", "clock", "random"]) ok(OS.pageReplace(R, f, p, { seed: s }).faults >= o, `OPT ≤ ${p}`);
      ok(OS.pageReplace(R, f + 1, "lru").faults <= OS.pageReplace(R, f, "lru").faults, "LRU 스택 성질");
      ok(OS.pageReplace(R, f + 1, "opt").faults <= o, "OPT 스택 성질");
    }
    // LRU를 정의대로 다시 계산: 최근에 쓴 순서의 목록
    for (let f = 1; f <= 4; f++) { let list = [], faults = 0; R.forEach((p) => { const i = list.indexOf(p); if (i >= 0) list.splice(i, 1); else { faults++; if (list.length === f) list.shift(); } list.push(p); }); ok(faults === OS.pageReplace(R, f, "lru").faults, "LRU 정의"); }
  }
}

// 디스크 스케줄링: 헤드 53, 요청 98, 183, 37, 122, 14, 124, 65, 67
const Q = [98, 183, 37, 122, 14, 124, 65, 67];
ok(OS.diskSchedule(Q, 53, "fcfs").distance === 640, "FCFS 640");
ok(OS.diskSchedule(Q, 53, "sstf").distance === 236, "SSTF 236");
ok(OS.diskSchedule(Q, 53, "scan", { dir: "down" }).distance === 236, "SCAN 236");
ok(OS.diskSchedule(Q, 53, "cscan").distance === 382 && OS.diskSchedule(Q, 53, "cscan", { countReturn: false }).distance === 183, "C-SCAN");
ok(OS.diskSchedule(Q, 53, "look").distance === 299 && OS.diskSchedule(Q, 53, "clook").distance === 322, "LOOK, C-LOOK");
{ const r = OS.rng(3); for (let s = 0; s < 200; s++) { const q = OS.range(1 + r.int(10), () => r.int(200)), h = r.int(200); for (const p of ["fcfs", "sstf", "scan", "cscan", "look", "clook"]) ok(OS.sorted(OS.diskSchedule(q, h, p, { dir: r.bern(0.5) ? "up" : "down" }).order).join() === OS.sorted(q).join(), `${p}: 모든 요청을 한 번씩`); ok(OS.diskSchedule(q, h, "look").distance <= OS.diskSchedule(q, h, "scan").distance, "LOOK ≤ SCAN"); } }

// 메모리 할당
{
  const ops = [["a", "A", 20], ["a", "B", 30], ["a", "C", 10], ["f", "B"], ["a", "D", 25], ["f", "A"]];
  const b = OS.allocSim(100, ops, "best"), w = OS.allocSim(100, ops, "worst"), f = OS.allocSim(100, ops, "first");
  ok(b.steps[4].start === 20 && w.steps[4].start === 60 && f.steps[4].start === 20, "적합 정책의 선택");
  ok(b.free === 65 && b.largest === 40, "빈 공간");
  const r = OS.rng(4);
  for (let s = 0; s < 200; s++) {
    const live = [], seq = [];
    for (let i = 0; i < 40; i++) { if (live.length && r.bern(0.4)) seq.push(["f", live.splice(r.int(live.length), 1)[0]]); else { seq.push(["a", "x" + i, 1 + r.int(30)]); live.push("x" + i); } }
    for (const p of ["first", "best", "worst", "next"]) {
      const o = OS.allocSim(200, seq, p);
      o.steps.forEach((st) => { let at = 0; st.blocks.forEach((bl, i) => { ok(bl.start === at && bl.size > 0, `${p}: 블록이 빈틈없이 이어진다`); at += bl.size; if (i && bl.id == null) ok(st.blocks[i - 1].id != null, `${p}: 빈 블록은 합쳐진다`); }); ok(at === 200, `${p}: 크기의 합`); });
    }
  }
}

// 공식
near(OS.multiprog(0.8, 1), 0.2, 1e-12, "다중 프로그래밍 1개"); near(OS.multiprog(0.8, 4), 1 - 0.4096, 1e-12, "4개");
near(OS.amdahl(0.95, Infinity), 20, 1e-9, "암달 한계"); near(OS.amdahl(0.5, 2), 4 / 3, 1e-12, "암달");
{ const m = OS.mm1(0.8, 1); near(m.W, 5, 1e-12, "M/M/1 W"); near(m.L, 4, 1e-12, "M/M/1 L"); near(m.L, 0.8 * m.W, 1e-12, "리틀의 법칙"); ok(OS.mm1(1, 1).W === Infinity, "포화"); }
{ // M/M/1을 사건 단위로 시뮬레이션해 평균 체류 시간과 p99를 비교
  const r = OS.rng(11), lam = 0.7, mu = 1, T = []; let t = 0, free = 0;
  for (let i = 0; i < 400000; i++) { t += r.exp(1 / lam); const s = Math.max(t, free); free = s + r.exp(1 / mu); T.push(free - t); }
  near(OS.mean(T), OS.mm1(lam, mu).W, 0.06, "M/M/1 시뮬레이션 평균"); near(OS.quantile(T, 0.99), OS.mm1Quantile(lam, mu, 0.99), 0.5, "M/M/1 p99");
}
near(OS.eat(0.98, 100, 1), 102, 1e-9, "EAT 한 단계"); near(OS.eat(0.99, 100, 4), 104, 1e-9, "EAT 네 단계");
ok(OS.bytes(4096) === "4 KiB" && OS.bytes(1536, 1) === "1.5 KiB" && OS.bytes(512) === "512 B" && OS.bytes(16 * 2 ** 30) === "16 GiB", "bytes");
ok(OS.dur(3.4e-6) === "3.4 µs" && OS.dur(0.25) === "250 ms" && OS.dur(2e-9) === "2 ns", "dur");
ok(OS.hex(48879, 4) === "0xBEEF" && OS.bin(5, 8, 4) === "0000 0101" && OS.split(0x12345, 12).page === 0x12 && OS.split(0x12345, 12).offset === 0x345, "hex, bin, split");
console.log(`os.js: ${n} checks passed`);
