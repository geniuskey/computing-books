/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("scheduling");
const r2 = (v) => +v.toFixed(2);
// 첫 장면
c.has("사용자는 43 ms를 기다리고", "40 + 3");
// 그림 5-2와 FCFS
const book = [{ id: "A", burst: 24 }, { id: "B", burst: 3 }, { id: "C", burst: 3 }];
const fA = OS.schedule(book, "fcfs"), fB = OS.schedule([book[1], book[2], book[0]], "fcfs");
c.ok(fA.avg.wait === 17 && fB.avg.wait === 3, "17과 3");
c.has("(0 + 24 + 27) ÷ 3 = 17 ms", "FCFS 식"); c.has("(6 + 0 + 3) ÷ 3 = 3 ms", "바꾼 순서의 식");
c.ok(fB.jobs.find((j) => j.id === "A").wait === 6 && fB.jobs.find((j) => j.id === "C").wait === 3, "바꾼 순서의 대기");
c.has("대기 시간 A 0 · B 24 · C 27 → 평균 17", "그림 5-2 위"); c.has("평균 3", "그림 5-2 아래");
c.ok(c.html.includes('<rect x="150" y="40" width="480" height="34" style="fill:var(--c1)"/>') && c.html.includes('<rect x="270" y="160" width="480" height="34" style="fill:var(--c1)"/>'), "그림 5-2 막대(x = 150 + 20t)");
c.ok(OS.schedule(book, "sjf").avg.wait === 3, "SJF가 같은 배치");
// 그림 5-3
const P = [{ id: "P1", arrive: 0, burst: 8 }, { id: "P2", arrive: 1, burst: 4 }, { id: "P3", arrive: 2, burst: 9 }, { id: "P4", arrive: 3, burst: 5 }];
const sjf = OS.schedule(P, "sjf"), srtf = OS.schedule(P, "srtf");
c.near(sjf.avg.wait, 7.75, 1e-12, "SJF 7.75"); c.near(srtf.avg.wait, 6.5, 1e-12, "SRTF 6.5");
c.has("평균 대기 시간은 7.75 ms다", "본문 SJF"); c.has("6.5 ms로 준다", "본문 SRTF");
c.has("대기 시간 P1 0 · P2 7 · P3 15 · P4 9 → 평균 7.75", "그림 5-3 SJF"); c.has("대기 시간 P1 9 · P2 0 · P3 15 · P4 2 → 평균 6.5", "그림 5-3 SRTF");
c.ok(srtf.timeline.map((s) => s.id).join(" ") === "P1 P2 P4 P1 P3", "SRTF 순서");
c.ok(c.html.includes('<rect x="154" y="170" width="96" height="34" style="fill:var(--c2)"/>'), "그림 5-3 P2 막대(x = 130 + 24t)");
{ // 바꿔치기 논증: 동시에 도착한 작업의 모든 순서 중 SJF가 평균 대기 최소
  const perms = (a) => (a.length <= 1 ? [a] : [].concat(...a.map((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).map((p) => [x].concat(p)))));
  const r = OS.rng(2);
  for (let k = 0; k < 40; k++) { const b = OS.range(5, () => 1 + r.int(20)), jobs = b.map((x) => ({ burst: x })); const best = Math.min(...perms(jobs).map((p) => OS.schedule(p, "fcfs").avg.wait)); c.near(OS.schedule(jobs, "sjf").avg.wait, best, 1e-9, "SJF 최적"); }
}
// 지수 평균
const pred = c.fn("predictBursts"), series = c.fn("burstSeries");
c.eq(pred([6, 4, 6, 4, 13, 13, 13], 0.5, 10), [10, 8, 6, 6, 5, 9, 11, 12], "예측 예"); c.has("10 → 8 → 6 → 6 → 5 → 9 → 11 → 12 ms", "본문 예측");
{ const b = series(1), err = (a) => { const p = pred(b, a, 5); return OS.mean(b.map((x, i) => Math.abs(x - p[i]))); };
  c.ok(b.length === 45 && OS.mean(b.slice(0, 15)) < 3 && OS.mean(b.slice(15, 30)) > 7 && OS.mean(b.slice(30)) < 4.5, "세 단계");
  const errs = OS.range(21, (i) => err(i / 20)); c.ok(errs.indexOf(Math.max(...errs.slice(1))) === 1 || errs[2] === Math.max(...errs.slice(1)), "α = 0.1 근처의 오차가 가장 크다"); c.ok(err(0.1) > err(0.5) && err(0.1) > err(1), "α = 0.1이 가장 나쁨");
  c.ok(pred(b, 1, 5).slice(1).every((v, i) => v === b[i]), "α = 1이면 직전 값"); }
c.near(0.25 * 16 + 0.75 * 8, 10, 0, "퀴즈 예측");
// 라운드 로빈
const rr = OS.schedule(book, "rr", { quantum: 4 });
c.near(rr.avg.wait, 17 / 3, 1e-12, "RR 대기"); c.has("(6 + 4 + 7) ÷ 3 ≈ 5.67 ms", "RR 식"); c.near(rr.avg.response, 11 / 3, 1e-12, "RR 응답"); c.has("(0 + 4 + 7) ÷ 3 ≈ 3.67 ms", "RR 응답 식");
const eq = [{ id: "A", burst: 10 }, { id: "B", burst: 10 }, { id: "C", burst: 10 }], e1 = OS.schedule(eq, "fcfs"), e2 = OS.schedule(eq, "rr", { quantum: 1 });
c.ok(e1.avg.turnaround === 20 && e2.avg.turnaround === 29 && e1.avg.response === 10 && e2.avg.response === 1, "그림 5-4 평균");
c.eq(e2.jobs.map((j) => j.finish), [28, 29, 30], "RR 끝난 시각"); c.has("28, 29, 30 ms에 끝나 평균 29 ms", "예측 해설"); c.has("끝난 시각 A 28 · B 29 · C 30 · 평균 반환 29 · 평균 응답 1", "그림 5-4");
c.has(`약 ${(0.005 / 4.005 * 100).toFixed(2)}%`, "교환 비율 4 ms"); c.has(`약 ${(0.005 / 0.055 * 100).toFixed(1)}%`, "교환 비율 50 µs");
c.near(0.01 / (1 - 0.01) * 10, 0.101, 1e-3, "퀴즈: q ≈ 99c"); c.has("q ≈ 99c ≈ 0.99 ms", "퀴즈 해설"); c.has(`약 ${Math.round(10 / 110 * 100)}%를`, "100 µs");
{ const QJ = c.fn("quantumJobs"), QE = c.fn("quantumEval"), QS = [0.5, 1, 1.5, 2, 3, 4, 6, 8, 10, 20, 30, 50, 100, 200];
  for (let s = 1; s <= 6; s++) { const J = QJ(s), v = QS.map((q) => QE(J, q, 0.005).intTurn); c.ok(QS[v.indexOf(Math.min(...v))] === 2, `시드 ${s}: q = 2 ms에서 최소`); c.ok(v[QS.indexOf(20)] > 2 * v[3], "슬라이스가 커지면 빠르게 늘어남"); c.ok(v[0] > v[3], "2 ms보다 작으면 늦어짐"); }
  const J = QJ(1), heavy = QE(J, 0.5, 0.5); c.near(heavy.overhead, 0.5, 0.01, "CPU 절반이 교환"); c.ok(heavy.batchTurn > 1.5 * QE(J, 0.5, 0.005).batchTurn, "일괄 작업이 크게 늦어짐");
  c.ok(J.slice(0, 4).every((j) => j.burst === 200 && j.arrive === 0) && J.slice(4).every((j) => j.burst === 2 && j.arrive < 800), "작업 묶음"); }
// CPU와 장치
{ const ov = c.fn("overlapSim"), pct = (v) => (v * 100).toFixed(1) + "%";
  const F = ov("fcfs", 0, 2000), S = ov("srtf", 0, 2000), R = ov("rr", 10, 2000), R110 = ov("rr", 110, 2000);
  c.has(`시간의 ${pct(F.dev)}만 일한다`, "FCFS 장치"); c.has(`평균 ${F.wait.toFixed(1)} ms를 기다리는데`, "FCFS 대기"); c.has(`장치 이용률이 ${pct(S.dev)}로 오르고`, "SRTF 장치"); c.has(`평균 ${S.wait.toFixed(2)} ms가 된다`, "SRTF 대기");
  c.has(`${pct(F.share)}에서 ${pct(S.share)}로 줄지만`, "A의 몫"); c.has(`(시뮬레이션에서 ${pct(F.dev)})`, "예측 해설"); c.has(`FCFS의 장치 이용률 ${pct(F.dev)}가 SRTF에서 ${pct(S.dev)}가`, "핵심 정리");
  [F, S, R].forEach((o) => c.ok(o.tl.every((x) => x != null), "CPU는 쉬지 않는다"));
  c.near(F.dev, 10 / 102, 0.01, "FCFS 장치 이용률 ≈ 10 ÷ 102"); c.ok(S.dev <= 10 / 11 + 1e-9 && S.dev > 0.88, "SRTF는 한 사이클 11 ms의 상한 근처");
  c.ok(R.dev > 0.8 && R110.dev === F.dev && R110.share === F.share, "RR: 100 ms보다 크면 FCFS와 같고 작으면 이용률이 오른다");
  const shareB = S.tl.filter((x) => x === "B").length / S.tl.length; c.near(shareB, (S.dev * 2000 / 10) / 2000 * 1, 0.02, "B의 CPU 몫 ≈ 사이클 수 × 1 ms"); }
// 우선순위
const P3 = [{ id: "P1", burst: 10, prio: 3 }, { id: "P2", burst: 1, prio: 1 }, { id: "P3", burst: 2, prio: 4 }, { id: "P4", burst: 1, prio: 5 }, { id: "P5", burst: 5, prio: 2 }];
const pr = OS.schedule(P3, "prio"); c.near(pr.avg.wait, 8.2, 1e-12, "우선순위 8.2"); c.ok(pr.timeline.map((s) => s.id).join() === "P2,P5,P1,P3,P4", "우선순위 순서"); c.has("평균 대기 시간은 8.2 ms다", "본문");
{ const ag = c.fn("agingSim"), a0 = ag(0.9, 0, 1, 3000), a5 = ag(0.9, 0.05, 1, 3000), b0 = ag(1, 0, 1, 3000), b1 = ag(1, 0.01, 1, 3000);
  c.has(`에이징이 없으면 L은 ${a0.done.toLocaleString("en-US")} ms에 끝나고, r = 0.05이면 ${a5.done} ms에 끝난다`, "에이징 결과");
  c.has(`${a0.mean.toFixed(1)} ms에서 ${a5.mean.toFixed(1)} ms로 늘어난다`, "짧은 작업의 대가"); c.ok(b0.done == null && b1.done === 1001, "요구 100%"); c.has("r = 0.01만 있어도 1,001 ms에 끝난다", "본문");
  c.ok(a5.done === 181 + 100 && a5.waited === 181, "기다린 181 ms(10 − 0.05w < 1) + 실행 100 ms");
  c.ok(OS.range(10, (s) => ag(0.9, 0.05, s + 1, 3000).done).every((d) => d <= 281), "r = 0.05이면 늘 281 ms 안에 끝난다");
  const d9 = OS.range(30, (s) => ag(0.9, 0, s + 1, 3000).done); c.ok(Math.min(...d9) >= 500 && Math.max(...d9) > 2000, "0.5초에서 2초 넘게까지");
  c.ok(OS.range(30, (s) => ag(1.05, 0, s + 1, 3000).done).every((d) => d == null) && OS.range(30, (s) => ag(1, 0, s + 1, 3000).done).filter((d) => d == null).length >= 25, "100% 이상이면 대개 못 끝남");
  c.ok(ag(0.5, 0, 1, 3000).prog.every((p, i, a) => !i || p[1] >= a[i - 1][1]), "진행률은 줄지 않는다"); }
// 퀴즈 1
{ const q = [{ id: "A", burst: 6 }, { id: "B", burst: 2 }, { id: "C", burst: 4 }]; c.near(OS.schedule(q, "fcfs").avg.wait - OS.schedule(q, "sjf").avg.wait, 2, 1e-12, "퀴즈 1"); }
c.done();
