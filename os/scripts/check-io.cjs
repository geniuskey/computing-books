/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("io");
const f2 = (v) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// 폴링·인터럽트·DMA (가정: 인터럽트 5 µs, PIO 200 MB/s, DMA 준비 1 µs)
const nc = c.fn("notifyCycle");
c.near(4096 / 200, 20.48, 1e-12, "4 KiB 복사"); c.has("CPU 시간 20.48 µs", "복사 시간");
{
  const p = nc("poll", 100, 4), i = nc("irq", 100, 4), d = nc("dma", 100, 4);
  c.has(`CPU를 ${f2(p.ioCpu)} µs 쓴다`, "폴링 CPU"); c.ok(p.latency === p.ioCpu, "폴링: 지연 = CPU");
  c.has(`${f2(i.ioCpu)} µs만 쓰지만`, "인터럽트 CPU"); c.has(`${i.latency - p.latency} µs 늘어 ${f2(i.latency)} µs`, "인터럽트 지연");
  c.has(`CPU를 ${d.ioCpu} µs만 쓴다`, "DMA CPU"); c.has(`CPU 비용은 여전히 ${nc("dma", 100, 256).ioCpu} µs`, "DMA 256 KiB");
  c.has(`CPU 시간 ${(262144 / 200).toLocaleString("en-US", { minimumFractionDigits: 2 })} µs`, "256 KiB PIO 복사");
  c.ok(p.bShare === 0 && i.bShare > 0 && d.bShare > i.bShare, "B의 몫");
  const p2 = nc("poll", 2, 4), i2 = nc("irq", 2, 4);
  c.has(`${f2(p2.ioCpu)} µs를 쓴다`, "예측: 폴링"); c.has(`${f2(i2.ioCpu)} µs다`, "예측: 인터럽트"); c.ok(p2.ioCpu < i2.ioCpu, "빠른 장치는 폴링이 싸다");
  c.ok(nc("poll", 5, 4).ioCpu === nc("irq", 5, 4).ioCpu, "교차점은 장치 시간 = 인터럽트 비용");
  for (const m of ["poll", "irq", "dma"]) for (const dv of [1, 100, 5000]) for (const kb of [4, 256]) { const r = nc(m, dv, kb); c.near(OS.sum(r.segs.map((s) => s.end - s.start)), r.cycle, 1e-9, "타임라인의 합"); c.ok(r.segs.every((s, k) => !k || Math.abs(s.start - r.segs[k - 1].end) < 1e-9), "빈틈 없는 타임라인"); }
  c.near(262144 / 200 / 1000, 1.31, 0.005, "퀴즈: 약 1.3 ms");
}

// 하드디스크
const hd = c.fn("hddTime");
{
  const h = hd(4096, 7200, 4, 150);
  c.has(`60 ÷ 7,200 = ${(60000 / 7200).toFixed(2)} ms`, "한 바퀴"); c.has(`평균 회전 지연은 ${h.rot.toFixed(2)} ms`, "회전 지연");
  c.has(`전송은 ${h.xfer.toFixed(3)} ms`, "전송"); c.ok(h.total.toFixed(2) === "8.19" && Math.round(h.iops) === 122 && h.mbps.toFixed(2) === "0.50", "8.19 ms, 122 IOPS, 0.50 MB/s");
  c.near(4 + 30000 / 7200 + 4096 / 150000, h.total, 1e-12, "독립 계산");
  c.has("300분의 1", "순차 대비"); c.near(150 / h.mbps, 300, 0.5, "300배");
  c.has(`${(4 + 30000 / 7200).toFixed(2)} ms와 같아지는`, "고정 비용"); c.near((4 + 30000 / 7200) * 1e-3 * 150e6 / 1e6, 1.2, 0.05, "1.2 MB");
  c.near(hd(1225000, 7200, 4, 150).mbps, 75, 1e-6, "1.2 MB에서 절반");
  const m1 = hd(2 ** 20, 7200, 4, 150).mbps / 150, m4 = hd(2 ** 22, 7200, 4, 150).mbps / 150;
  c.ok(m1 < 0.5 && m1 > 0.4 && m4 > 0.75, `1 MiB ${m1}, 4 MiB ${m4}`);
  c.ok(hd(4096, 15000, 4, 150).mbps / 150 < 0.01, "15,000 RPM도 1% 미만");
}

// 디스크 스케줄링
const Q = [98, 183, 37, 122, 14, 124, 65, 67], dw = c.fn("diskWaits");
{
  const rows = [["fcfs", "up", "FCFS"], ["sstf", "up", "SSTF"], ["scan", "down", "SCAN(아래로)"], ["cscan", "up", "C-SCAN(위로)"], ["look", "up", "LOOK(위로)"], ["clook", "up", "C-LOOK(위로)"]];
  rows.forEach(([p, d, name]) => {
    const r = OS.diskSchedule(Q, 53, p, { dir: d }), w = dw(r.order, r.path);
    c.has(`${name} ${r.distance} ${OS.mean(w).toFixed(1)}`, `표 ${name}`);
    c.ok(w.length === Q.length && w.every((x, i) => !i || x >= w[i - 1]) && w[w.length - 1] === r.distance, `${p}: 대기`);
  });
  c.has("모두 640 실린더", "FCFS"); c.has("65 → 67 → 37 → 14 → 98", "SSTF 순서"); c.ok(OS.diskSchedule(Q, 53, "sstf").order.slice(0, 5).join() === "65,67,37,14,98", "SSTF 순서 계산");
  c.has("53 → 37 → 14 → 0 → 65", "SCAN 경로"); c.ok(OS.diskSchedule(Q, 53, "scan", { dir: "down" }).path.slice(0, 5).join() === "53,37,14,0,65", "SCAN 경로 계산");
  c.has("236 실린더면", "SSTF 236"); c.has("이동을 포함해 382", "C-SCAN"); c.has("LOOK은 299, C-LOOK은 322", "LOOK");
  // 직접 따져 본 대기: 같은 실린더 요청이 두 개여도 둘 다 같은 순간에 처리된다
  c.eq(dw([5, 5, 9], [3, 5, 9]), [2, 2, 6], "중복 요청의 대기");
  // 그림 15-3 좌표
  [["fcfs", "FCFS"], ["sstf", "SSTF"], ["clook", "C-LOOK"]].forEach(([p, name], k) => {
    const r = OS.diskSchedule(Q, 53, p), x0 = 20 + k * 262, X = (v) => +(x0 + 10 + v * 1.1).toFixed(1), Y = (i) => 48 + i * 22;
    c.ok(c.html.includes(`<text x="${x0 + 230}" y="24" text-anchor="end" class="t-dim">이동 ${r.distance}</text>`), `그림 15-3 ${name} 거리`);
    for (let i = 1; i < r.path.length; i++) c.ok(c.html.includes(`<line x1="${X(r.path[i - 1])}" y1="${Y(i - 1)}" x2="${X(r.path[i])}" y2="${Y(i)}"`), `그림 15-3 ${name} 선 ${i}`);
    r.path.forEach((v, i) => c.ok(c.html.includes(`<circle cx="${X(v)}" cy="${Y(i)}"`), `그림 15-3 ${name} 점 ${i}`));
  });
}

// SSD의 FTL
{
  const mk = c.fn("ftlNew", ["ftlProgram", "ftlGc", "ftlWrite"]), wr = c.fn("ftlWrite", ["ftlProgram", "ftlGc"]);
  const wa = (op, used, trim, seed = 1) => { const st = mk({ op, used, trim, seed }); for (let i = 0; i < 20000; i++) wr(st, st.r.int(st.live)); st.host = 0; st.flash = 0; for (let i = 0; i < 40000; i++) wr(st, st.r.int(st.live)); return { wa: st.flash / st.host, st }; };
  const full = wa(0.07, 1, false), half = wa(0.07, 0.5, false), trim = wa(0.07, 0.5, true);
  c.ok(full.wa.toFixed(1) === "9.5", `TRIM 없음 가득: ${full.wa}`); c.has("약 9.5배", "예측"); c.has("약 9.5페이지", "예측 해설");
  c.ok(trim.wa.toFixed(1) === "1.2", `TRIM 50%: ${trim.wa}`); c.has("1.2배 정도로", "해볼 것 ①");
  c.ok(half.wa.toFixed(1) === "5.9", `TRIM 없음 50%: ${half.wa}`); c.has("약 5.9배로", "해볼 것 ②");
  c.ok(Math.min(...half.st.erases) === 0, "지워지지 않은 블록이 남는다"); c.ok(Math.min(...trim.st.erases) > 0, "TRIM이면 모두 지워진다");
  c.ok(wa(0.28, 1, false).wa < wa(0.15, 1, false).wa && wa(0.15, 1, false).wa < full.wa, "오버 프로비저닝이 클수록 쓰기 증폭이 작다");
  for (let s = 2; s <= 6; s++) c.ok(Math.abs(wa(0.07, 1, false, s).wa - full.wa) < 0.6, `시드 ${s}에서도 비슷하다`);
  // 매핑 일관성: 정의대로 다시 센다
  [full.st, half.st, trim.st].forEach((st) => {
    let valid = 0; for (let b = 0; b < st.B; b++) { let v = 0; for (let i = 0; i < st.P; i++) if (st.owner[b * st.P + i] >= 0) v++; c.ok(v === st.valid[b], "블록별 유효 페이지 수"); valid += v; }
    let mapped = 0; for (let l = 0; l < st.L; l++) if (st.map[l] >= 0) { mapped++; c.ok(st.owner[st.map[l]] === l, "매핑 표와 역매핑"); }
    c.ok(valid === mapped && st.free.length >= 2 && st.free.every((b) => st.valid[b] === 0), "유효 페이지 = 매핑된 논리 페이지, 빈 블록은 비어 있다");
  });
  c.has("장치를 채운 뒤 첫 20,000번을 빼고", "측정 방법"); c.has("무작위 쓰기 60,000번", "첫 화면");
}

// 대기열
{
  const m = (r) => OS.mm1(r * 1e4, 1e4).W * 1e6;
  c.ok(Math.round(m(0.5)) === 200 && Math.round(m(0.8)) === 500 && Math.round(m(0.9)) === 1000, "200, 500, 1000 µs");
  c.has("이용률 50%에서 평균 지연은 200 µs", "50%"); c.has("80%에서 500 µs", "80%"); c.has("90%에서는 1 ms", "90%");
  c.near(Math.log(100), 4.6, 0.01, "ln 100"); c.has(`ln 100 ≈ ${Math.log(100).toFixed(1)}배`, "p99 배수");
  c.has(`p99는 약 ${(OS.mm1Quantile(9000, 10000, 0.99) * 1e3).toFixed(2)} ms`, "p99");
  // 그림 15-4
  const X = (r) => +(70 + (r / 0.95) * 690).toFixed(1), Y = (w) => +(250 - (w / 2000) * 220).toFixed(1);
  const curve = OS.linspace(0, 0.95, 58).map((r, i) => `${i ? "L" : "M"}${X(r)} ${Y(m(r))}`).join(" ");
  const p99 = OS.linspace(0, 0.95, 58).filter((r) => OS.mm1Quantile(r * 1e4, 1e4, 0.99) * 1e6 <= 2000).map((r, i) => `${i ? "L" : "M"}${X(r)} ${Y(OS.mm1Quantile(r * 1e4, 1e4, 0.99) * 1e6)}`).join(" ");
  c.ok(c.html.includes(`<path d="${curve}"`), "그림 15-4 평균 곡선"); c.ok(c.html.includes(`<path d="${p99}"`), "그림 15-4 p99 곡선");
  [[0.5, 200], [0.8, 500], [0.9, 1000]].forEach(([r, w]) => c.ok(c.html.includes(`cx="${X(r)}" cy="${Y(w)}"`), `그림 15-4 점 ${r}`));
  [0, 500, 1000, 1500, 2000].forEach((w) => c.ok(c.html.includes(`y="${Y(w) + 4}">${w}</text>`), `그림 15-4 눈금 ${w}`));
  // 퀴즈
  c.near(OS.mm1(9000, 10000).W, 1e-3, 1e-12, "퀴즈: 1 ms"); c.near(100 / 0.9, 111, 0.2, "퀴즈: 111 µs"); c.near(32 / 200000 * 1e6, 160, 1e-9, "퀴즈: 160 µs");
}

// 큐 깊이
{
  const qd = c.fn("qdSim"), r1 = qd(1, 16, 100, 20000, 1), r16 = qd(16, 16, 100, 20000, 1), r128 = qd(128, 16, 100, 20000, 1);
  c.near(r1.iops, 10000, 300, "QD1 약 10,000"); c.near(r16.iops / r1.iops, 16, 0.6, "QD16은 16배"); c.near(r16.mean, 100, 5, "QD16 지연 그대로");
  c.near(r128.iops, 160000, 4000, "천장 160,000"); c.near(r128.mean / r16.mean, 8, 0.3, "지연 8배"); c.near(r128.mean, 800, 25, "약 800 µs");
  c.has("초당 약 10,000개", "QD1"); c.has("초당 160,000개라는 천장", "천장"); c.has("약 100 µs에서 약 800 µs로 8배", "예측 해설");
  [1, 4, 16].forEach((k) => [1, 8, 64].forEach((q) => { const r = qd(q, k, 100, 20000, 3); c.near((r.iops / 1e6) * r.mean, q, 0.03 * q + 0.02, `리틀의 법칙 k=${k} QD=${q}`); c.ok(r.iops <= (k * 1e6) / 100 * 1.05, "처리량 천장"); }));
  // QD 1, 병렬 단위 1: 지수분포 평균 100의 p99 = 100 ln 100
  const s1 = qd(1, 1, 100, 60000, 7); c.near(s1.p99, 100 * Math.log(100), 25, "지수분포 p99");
}
c.done();
