/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("intro");
const f2 = (ms) => (ms / 1000).toFixed(2);

// 일괄 처리와 시분할: 표와 본문
{
  const jobs = c.fn("batchJobs")(5);
  c.ok(jobs.length === 6 && jobs[0].burst === 60000 && jobs[5].arrive === 9880 && jobs[1].burst === 50, "batchJobs");
  { const a = c.fn("batchJobs")(10).slice(1).map((j) => j.arrive); for (let i = 1; i < 10; i++) c.ok(a[i] - a[i - 1] > 1400 && a[i] - a[i - 1] < 2700, "약 2초 간격"); }
  const fc = OS.schedule(jobs, "fcfs"), rr = OS.schedule(jobs, "rr", { quantum: 100 });
  const cf = fc.jobs.slice(1).map((j) => j.turnaround), cr = rr.jobs.slice(1).map((j) => j.turnaround);
  c.has(cf.map(f2).join(" · ") + "초", "일괄 처리 응답 시간"); c.has(cr.map(f2).join(" · ") + "초", "시분할 응답 시간");
  c.has(`${f2(OS.mean(cf))}초 ${f2(fc.jobs[0].finish)}초`, "일괄 처리 평균·끝"); c.has(`${f2(OS.mean(cr))}초 ${f2(rr.jobs[0].finish)}초`, "시분할 평균·끝");
  c.has(`평균 응답 시간이 ${f2(OS.mean(cf))}초에서 ${f2(OS.mean(cr))}초로`, "본문"); c.near(OS.mean(cf) / OS.mean(cr), 530, 5, "약 530분의 1"); c.has(`${f2(OS.min(cr))}초에서 ${f2(OS.max(cr))}초까지`, "흩어짐"); c.ok(cr.every((v) => v >= 50 && v <= 150), "50 ms에 0~100 ms");
  c.near(rr.jobs[0].finish - fc.jobs[0].finish, 250, 1e-9, "0.25초 늦게"); c.has(`평균 ${Math.floor(OS.mean(cf) / 1000)}초 만에, 100 ms 조각의 시분할에서 ${(OS.mean(cr) / 1000).toFixed(1)}초 만에`, "핵심 정리");
  // 시간 조각이 길수록 평균 응답이 늘고, 아주 길면 일괄 처리에 가까워진다
  const avg = (q) => OS.mean(OS.schedule(jobs, "rr", { quantum: q }).jobs.slice(1).map((j) => j.turnaround));
  c.ok(avg(100) < avg(300) && avg(300) < avg(1000) && avg(1000) < avg(2000), "조각이 길수록 응답이 늘어난다"); c.ok(avg(10) > avg(50), "아주 짧은 조각에서는 조금 늦어진다");
  { const q = [500, 1000, 2000].map((v) => (avg(v) - 50) / v); c.ok(q.every((r) => r > 0.4 && r < 0.75), "대략 조각의 절반쯤"); }
  c.ok(Math.abs(avg(1e9) - OS.mean(cf)) < 1e-6, "조각이 무한하면 일괄 처리와 같다");
}

// 그림 1-2: 세 프로세스, q = 10, c = 1
{
  const t = OS.schedule([{ id: "A", burst: 1e6 }, { id: "B", burst: 1e6 }, { id: "C", burst: 1e6 }], "rr", { quantum: 10, switchCost: 1 });
  const row = { A: 40, B: 80, C: 120, cs: 160 }, col = { A: "c1", B: "c2", C: "c3" };
  const seg = t.timeline.filter((s) => s.start < 66);
  seg.forEach((s) => c.ok(c.html.includes(`<rect x="${90 + s.start * 10}" y="${row[s.id]}" width="${(Math.min(s.end, 66) - s.start) * 10}" height="26" rx="3"${s.id === "cs" ? ' class="f-warn-soft"' : ` style="fill:var(--${col[s.id]})"`}/>`), `그림 1-2 ${s.id} ${s.start}`));
  c.ok(seg[seg.length - 1].end === 66, "66 ms에서 끝난다");
  c.has("66 ms 가운데 6 ms, 즉 11분의 1", "그림 1-2 설명"); c.ok(OS.sum(seg.filter((s) => s.id === "cs").map((s) => s.end - s.start)) === 6, "교환 6 ms");
  const a = seg.filter((s) => s.id === "A"); c.ok(a[1].start - a[0].end === 23, "23 ms"); c.has("23 ms를 기다린다", "그림 설명");
  c.has(`1 ÷ 11 ≈ ${(100 / 11).toFixed(1)}%`, "교환 비율");
  const ts = c.fn("timeshare");
  for (const [n, q, cc] of [[3, 10, 1], [2, 5, 0.5], [5, 20, 2], [4, 1, 1]]) { const r = ts(n, q, cc, 120); c.near(r.gap, (n - 1) * q + n * cc, 1e-9, `간격 공식 n=${n}`); c.near(r.share, q / (n * (q + cc)), 1e-12, "몫"); }
  c.has("(n − 1)q + nc", "간격 공식"); c.near(ts(3, 1, 1, 120).waste, 0.5, 1e-12, "1 ms 조각에서 절반"); c.ok(ts(1, 10, 1, 120).gap === 0 && ts(1, 10, 1, 120).waste === 0, "프로세스 하나");
  // 교환 비용이 0이면 정확히 1/n씩: 시간표에서 직접 잰다
  { const r = ts(4, 7, 0, 120), busy = (id) => OS.sum(r.timeline.filter((s) => s.id === id && s.end <= 280).map((s) => s.end - s.start)); c.ok(busy("A") === busy("D") && busy("A") === 70, "교환 비용 0에서 똑같이 나눈다"); }
}

// 다중 프로그래밍
{
  const pc = (v) => (v * 100).toFixed(1) + "%";
  c.has(`1 − 0.8⁴ = ${pc(OS.multiprog(0.8, 4))}`, "4개"); c.has(`열 개면 ${pc(OS.multiprog(0.8, 10))}`, "10개");
  c.ok(OS.multiprog(0.8, 10) < 0.9 && OS.multiprog(0.8, 11) > 0.9, "90%는 11개부터"); c.has(`n = 11에서 ${pc(OS.multiprog(0.8, 11))}`, "그림 1-4");
  for (const p of [0.5, 0.8, 0.95]) c.ok(c.html.includes(`<polyline points="${OS.range(12, (i) => `${90 + (i + 1) * 55},${+(250 - OS.multiprog(p, i + 1) * 200).toFixed(1)}`).join(" ")}"`), `그림 1-4 p=${p}`);
  c.has(`1 − 0.6³ = 1 − 0.216 = ${OS.multiprog(0.6, 3).toFixed(3)}`, "퀴즈 3"); c.has(`약 ${Math.round(OS.multiprog(0.6, 3) * 100)}%`, "퀴즈 3 정답");
  // 시뮬레이터를 정확한 대기열 모형과 비교한다.
  // 따로: 수리공 모형(CPU에 k개가 있는 상태의 확률 ∝ n!/(n−k)! (c/d)^k). 함께: 두 역의 닫힌 망(∝ (c/d)^k)
  const exOwn = (n, p) => { const r = (1 - p) / p; let s = 0, f = 1; for (let k = 0; k <= n; k++) { s += f * r ** k; f *= n - k; } return 1 - 1 / s; };
  const exShared = (n, p) => { const r = (1 - p) / p; let s = 0; for (let k = 0; k <= n; k++) s += r ** k; return 1 - 1 / s; };
  const sim = c.fn("mpSim"), avgSim = (n, p, sh) => OS.mean(OS.range(6, (i) => sim(n, p, 20000, 50 + i, sh).util));
  for (const [n, p] of [[1, 0.8], [2, 0.8], [4, 0.8], [8, 0.5], [4, 0.95]]) { c.near(avgSim(n, p, false), exOwn(n, p), 0.012, `따로 n=${n} p=${p}`); c.near(avgSim(n, p, true), exShared(n, p), 0.015, `함께 n=${n} p=${p}`); }
  for (let n = 2; n <= 12; n++) c.ok(exOwn(n, 0.8) > OS.multiprog(0.8, n), `따로: 공식보다 높다 n=${n}`);
  c.near(exOwn(1, 0.8), OS.multiprog(0.8, 1), 1e-12, "하나일 때는 같다");
  for (let n = 1; n <= 40; n++) c.ok(exShared(n, 0.8) < 0.25 + 1e-12, "함께: 25%를 넘지 못한다");
  c.near(exShared(20, 0.8), 0.25, 0.001, "20개면 25% 근처"); c.near(avgSim(20, 0.8, true), 0.25, 0.012, "시뮬레이션 20개");
  c.has("상한은 2 ÷ 8 = 25%", "예측 해설"); c.near((1 - 0.8) * 10, 2, 1e-12, "CPU 2 ms"); c.near(10 / 8, 1.25, 1e-12, "1.25개분");
  c.ok(sim(4, 0.8, 4000, 9, false).wait > sim(1, 0.8, 4000, 9, false).wait, "바빠질수록 오래 기다린다");
}

// 잃어버린 갱신
{
  const run = c.fn("raceRun");
  for (const n of [1, 5, 100, 1000]) c.ok(run(n, 0, 3) === 2 * n, "전환이 없으면 2N");
  const R = (s) => OS.range(300, (i) => run(1000, s, 10 + i));
  R(0.5).concat(R(0.01)).forEach((v) => c.ok(v >= 2 && v <= 2000, "결과는 2N 이하"));
  const right = OS.range(2000, (i) => run(100, 0.001, 5000 + i)).filter((v) => v === 200).length / 2000; c.near(right, 0.8, 0.06, `0.1%, N = 100에서 80번 안팎(${right})`);
  c.ok(R(0.01).filter((v) => v === 2000).length === 0, "1%에서는 거의 늘 틀린다");
  c.ok(OS.mean(R(0.5)) < 0.8 * 2000, "50%에서 상당 부분이 사라진다");
  // 작은 경우를 전수 탐색: N = 1이면 결과는 1 또는 2, N = 2면 가장 작은 값은 2
  const all = (n) => { const out = new Set(); const go = (x, pc, reg, left) => { if (!left[0] && !left[1]) { out.add(x); return; } for (const t of [0, 1]) { if (!left[t]) continue; const p2 = pc.slice(), r2 = reg.slice(), l2 = left.slice(); let x2 = x; if (p2[t] === 0) r2[t] = x; else if (p2[t] === 1) r2[t]++; else { x2 = r2[t]; l2[t]--; } p2[t] = (p2[t] + 1) % 3; go(x2, p2, r2, l2); } }; go(0, [0, 0], [0, 0], [n, n]); return [...out].sort((a, b) => a - b); };
  c.eq(all(1), [1, 2], "N = 1 전수"); c.eq(all(2), [2, 3, 4], "N = 2 전수");
  const seen = new Set(OS.range(4000, (i) => run(2, 0.5, i))); [...seen].forEach((v) => c.ok(all(2).includes(v), "시뮬레이션 결과는 가능한 값"));
}

// 지연 쓰기
{
  const dur = c.fn("durableAt"), lost = c.fn("flushLost", ["durableAt"]);
  c.ok(dur(0.3, 30, 5) === 35 && dur(4.9, 30, 5) === 35 && dur(5.2, 30, 5) === 40 && dur(5, 30, 5) === 35, "durableAt");
  c.has(`평균 2 × ${30 + 5 / 2} = ${2 * (30 + 5 / 2)}장`, "예측 해설"); c.has("약 65장", "예측 정답"); c.has(`평균 ${30 + 5 / 2}초`, "평균 머무는 시간");
  for (const [lam, E, W] of [[2, 30, 5], [5, 10, 3], [1, 0, 7]]) {
    const r = OS.rng(lam * 100 + E), H = 6000, wr = []; for (let t = r.exp(1 / lam); t < H; t += r.exp(1 / lam)) wr.push(t);
    const g = OS.rng(99), m = OS.mean(OS.range(3000, () => lost(wr, 200 + g() * (H - 300), E, W, false)));
    c.near(m, lam * (E + W / 2), 0.04 * lam * (E + W / 2) + 0.2, `λ(E + W/2) λ=${lam} E=${E} W=${W}`);
    c.ok(lost(wr, 3000, E, W, true) === 0, "fsync면 0");
  }
}

// 퀴즈 2
c.has(`0.5 ÷ 20.5 ≈ ${(0.5 / 20.5 * 100).toFixed(1)}%에서 0.5 ÷ 2.5 = ${0.5 / 2.5 * 100}%`, "퀴즈 2"); c.has("약 2.4%에서 20%로", "퀴즈 2 보기");
c.done();
