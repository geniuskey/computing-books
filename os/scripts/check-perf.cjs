/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("perf");

// ---------------- 부하 평균 ----------------
const la = c.fn("loadAvgSeries");
{
  // 0 → 8 계단: 12번(60초) 고친 뒤 L = 8(1 − e^{−60/T})로 닫힌 꼴과 같아야 한다
  const s = la((t) => (t >= 0 ? 8 : 0), 600), at60 = s.find((p) => p.t === 60).l;
  [60, 300, 900].forEach((T, i) => c.near(at60[i], 8 * (1 - Math.exp(-60 / T)), 1e-9, `계단 ${T}초`));
  c.ok(at60.map((v) => v.toFixed(2)).join(", ") === "5.06, 1.45, 0.52", "5.06, 1.45, 0.52");
  c.has("1분 뒤 세 값은 5.06, 1.45, 0.52다", "본문"); c.has("5.06, 1.45, 0.52와 비교", "해볼 것");
  c.near(1 - Math.exp(-1), 0.63, 5e-3, "0.63n");
  // 시뮬레이터 기본값(2분에 시작, 5분 동안 8개): 급증 1분 뒤 = 계단 1분 뒤
  const start = 120, nAt = (n, len) => (t) => (t >= start && t < start + len * 60 ? n : 0);
  const d = la(nAt(8, 5), 1200); c.ok(d.find((p) => p.t === 180).l.every((v, i) => Math.abs(v - at60[i]) < 1e-12), "기본값 = 계단");
  // 1분짜리 급증은 15분 값이 1을 넘지 못한다
  c.ok(Math.max(...la(nAt(8, 1), 1200).map((p) => p.l[2])) < 1, "1분 급증: 15분 값 < 1"); c.has("15분 값은 1도 넘지 못한다", "해볼 것");
  // uptime 예: 19:00부터 평소 8, 21:00부터 4분 동안 62로 선형 증가, 21:08:40에 측정
  const up = la((t) => (t < 7200 ? 8 : t < 7440 ? 8 + (54 * (t - 7200)) / 240 : 62), 7720), last = up[up.length - 1];
  c.ok(last.t === 7720, "21:08:40"); c.ok(last.l.map((v) => v.toFixed(2)).join(", ") === "61.87, 47.26, 27.18", "uptime 세 값");
  c.has("21:08:40 up 41 days, 3:12, 1 user, load average: 61.87, 47.26, 27.18", "uptime 출력");
  // 독립 계산: 같은 점화식을 직접 굴린다
  { const L = [8, 8, 8]; for (let t = 5; t <= 7720; t += 5) { const u = t - 5, n = u < 7200 ? 8 : u < 7440 ? 8 + (54 * (u - 7200)) / 240 : 62; [60, 300, 900].forEach((T, i) => { const e = Math.exp(-5 / T); L[i] = L[i] * e + n * (1 - e); }); }
    L.forEach((v, i) => c.near(v, last.l[i], 3e-3, "uptime 독립(시작값 0과 8의 차이만큼)")); }
}

// ---------------- vmstat과 iowait ----------------
{
  const vs = c.fn("vmstatSim"), avg = c.fn("vmstatAvg");
  const bins = vs({ cpus: 8, io: 8, cpuTasks: 8, cpuAt: 10000, burst: 1, wait: 9, dur: 20000, seed: 1 }), a = avg(bins, 0, 10000), b = avg(bins, 10000, 20000);
  c.ok(bins.length === 40 && bins.every((x) => Math.abs(x.us + x.wa + x.id - 1) < 1e-12), "칸마다 us + wa + id = 1");
  // 독립 근사: 경쟁이 없으면 I/O 작업은 ceil(Exp(1))ms 일하고 ceil(Exp(9)) − 1ms 막힌다
  const run = 1 / (1 - Math.exp(-1)), blk = 1 / (1 - Math.exp(-1 / 9)) - 1, cyc = run + blk;
  c.near(a.us, run / cyc, 0.01, "앞 us"); c.near(a.b, (8 * blk) / cyc, 0.15, "앞 b"); c.near(a.iops, (8 * 1000) / cyc, 20, "앞 I/O 완료");
  c.ok(Math.round(a.us * 100) === 16 && Math.round(a.wa * 100) === 84 && a.b.toFixed(1) === "6.7" && Math.round(a.iops) === 795, "앞 10초 16%, 84%, 6.7, 795");
  c.ok(b.us === 1 && b.wa === 0 && b.b.toFixed(1) === "6.1" && Math.round(b.iops) === 715, "뒤 10초 100%, 0%, 6.1, 715");
  c.has("앞 10초는 us 16%, wa 84%이고 b는 평균 6.7이다", "본문"); c.has("us 100%, wa 0%인데 b는 6.1로", "본문"); c.has("초당 795번에서 715번으로", "본문");
  // I/O 작업 0개면 쉬는 시간은 모두 id, CPU 작업 16개면 I/O 완료가 준다
  const z = avg(vs({ cpus: 8, io: 0, cpuTasks: 0, cpuAt: 10000, burst: 1, wait: 9, dur: 20000, seed: 1 }), 0, 20000); c.ok(z.wa === 0 && z.id === 1, "I/O 0개");
  const h = avg(vs({ cpus: 8, io: 8, cpuTasks: 16, cpuAt: 10000, burst: 1, wait: 9, dur: 20000, seed: 1 }), 10000, 20000); c.ok(h.iops < b.iops, "CPU 16개: I/O 완료 감소");
  // vmstat 예시: bi 768000 KiB/s = 750 MiB/s = 1 MiB 읽기 750번, us+sy = 72
  c.ok(768000 / 1024 === 750 && 68 + 4 === 72 && 69 + 4 + 27 === 100 && 68 + 4 + 28 === 100, "vmstat 예시 산수");
}

// ---------------- 대기열 ----------------
const mmc = c.fn("mmc", ["erlangC"]), mq = c.fn("mmcQuantile", ["erlangC", "mmc"]);
// 얼랭 C를 정의대로(합으로) 다시 계산
const erlangCSum = (cc, a) => { let s = 0, f = 1; for (let k = 0; k < cc; k++) { s += Math.pow(a, k) / f; f *= k + 1; } const top = (Math.pow(a, cc) / f) * (cc / (cc - a)); return top / (s + top); };
{
  const q = mmc(2000, 1000 / 3, 8), q2 = mmc(2000, 1000 / 3.6, 8);
  c.near(q.C, erlangCSum(8, 6), 1e-12, "얼랭 C 8, 6"); c.near(q2.C, erlangCSum(8, 7.2), 1e-12, "얼랭 C 8, 7.2");
  c.near(q.rho, 0.75, 1e-12, "ρ 0.75"); c.near(q.W * 1000, 3.54, 5e-3, "W 3.54"); c.near(q.Wq * 1000, 0.54, 5e-3, "Wq 0.54"); c.near(q.L, 7.07, 5e-3, "L 7.07");
  c.near(q2.rho, 0.9, 1e-12, "ρ 0.9"); c.near(q2.W * 1000, 6.76, 5e-3, "W 6.76"); c.near(q2.Wq * 1000, 3.16, 5e-3, "Wq 3.16"); c.ok((q2.W / q.W).toFixed(1) === "1.9", "1.9배");
  c.near(8 / 0.003, 2667, 0.5, "2,667건"); c.near(2000 * 0.003536, 7.07, 5e-3, "리틀 7.07");
  const p99 = mq(2000, 1000 / 3, 8, 0.99) * 1000, p99b = mq(2000, 1000 / 3.6, 8, 0.99) * 1000;
  c.near(p99, 14.7, 0.05, "p99 14.7"); c.near(p99b, 25.5, 0.05, "p99 25.5");
  // 독립: 응답 = (확률 C로 Exp(cμ − λ)) + Exp(μ) 표본 200만 개의 99% 분위수
  { const r = OS.rng(11), mc = (lam, S) => { const Q = mmc(lam, 1000 / S, 8), th = 8000 / S - lam, x = new Float64Array(2e6); for (let i = 0; i < x.length; i++) x[i] = (r() < Q.C ? r.exp(1000 / th) : 0) + r.exp(S); x.sort(); return x[Math.floor(0.99 * x.length)]; };
    c.near(mc(2000, 3), p99, 0.15, "p99 몬테카를로"); c.near(mc(2000, 3.6), p99b, 0.25, "p99(3.6) 몬테카를로"); }
  // 코어마다 따로: M/M/1, λ = 250
  const m1 = (lam, S) => S / (1 - (lam * S) / 1000);
  c.near(m1(250, 3), 12, 1e-9, "M/M/1 12"); c.near(m1(250, 3) * Math.log(100), 55.3, 0.05, "M/M/1 p99 55"); c.near(mq(250, 1000 / 3, 1, 0.99) * 1000, m1(250, 3) * Math.log(100), 1e-3, "mmcQuantile c=1");
  c.near(m1(250, 3.6), 36, 1e-9, "M/M/1 36"); c.near(m1(250, 3.6) / m1(250, 3), 3, 1e-9, "3배");
  c.has("평균 응답 시간은 3.54 ms, p99는 14.7 ms다", "본문"); c.has("평균 12 ms, p99 55 ms가 된다", "본문"); c.has("평균 응답 시간은 6.76 ms로 1.9배, p99는 25.5 ms가 된다", "본문");
  c.has("0.54 ms에서 3.16 ms로", "예측 해설"); c.has("3.54 ms에서 6.76 ms로 약 1.9배", "예측 해설"); c.has("12 ms에서 36 ms로 3배", "예측 해설"); c.has("평균 \\(2000 \\times 0.003536 \\approx 7.07\\)개", "리틀");
  // 사건 단위 시뮬레이션(캐시 실패 없음)과 공식이 맞는지
  const inc = c.fn("incidentSim"), o = inc({ lambda: 2000, cpuMs: 3, cores: 8, threads: 1e9, miss: 0, readMs: 1, dur: 20000, warm: 2000, seed: 1 });
  c.near(o.mean, q.W * 1000, 0.1, "DES 평균"); c.near(o.p99, p99, 0.6, "DES p99"); c.near(o.R, q.L, 0.15, "DES L"); c.near(o.cpu, 0.75, 0.01, "DES 이용률");
  // 그림 20-2: 좌표 x = 70 + 700ρ, y = 260 − 20·W/S
  const path = (f, n) => OS.range(n, (i) => i * 0.05).map((rho, i) => `${i ? "L" : "M"}${(70 + rho * 700).toFixed(1)} ${(260 - f(rho) * 20).toFixed(1)}`).join(" ");
  const p1 = path((rho) => 1 / (1 - rho), 19), p8 = path((rho) => (rho === 0 ? 1 : mmc(rho * 8, 1, 8).W), 20);
  c.ok(c.html.includes(`<path d="${p1}"`), "그림 20-2 M/M/1 곡선"); c.ok(c.html.includes(`<path d="${p8}"`), "그림 20-2 M/M/8 곡선");
  c.ok((1 / 0.25).toFixed(1) === "4.0" && (q.W / 0.003).toFixed(2) === "1.18" && Math.round(1 / (1 - 0.9)) === 10, "4.0배, 1.18배, 10배");
  c.has("창구 1개: 4.0배", "그림"); c.has("창구 8개: 1.18배", "그림"); c.has("90%에서 10배", "캡션");
  c.ok(c.html.includes(`cx="595" cy="180"`) && c.html.includes(`cx="595" cy="236.4"`), "그림 20-2 점");
  // 퀴즈: 리틀 60건, M/M/1 2.5배
  c.near(1200 * 0.05, 60, 1e-9, "퀴즈 60건"); c.near(m1(0.8, 1000) / m1(0.5, 1000), 2.5, 1e-9, "퀴즈 2.5배");
}

// ---------------- 페이지 캐시와 사건 재현 ----------------
{
  const sd = c.fn("stackDistances"), hr = c.fn("hitRate"), refs = c.fn("cacheRefs", ["zipfCdf", "zipfDraw"]), inc = c.fn("incidentSim");
  const R = refs(50000, 1, 60000, 7), dist = sd(R, 20000);
  // 독립: Map으로 진짜 LRU 캐시를 돌려 같은 적중률이 나오는지
  const lru = (cap) => { const m = new Map(); let h = 0, n = 0; for (let t = 0; t < R.length; t++) { const k = R[t], hit = m.has(k); if (hit) m.delete(k); m.set(k, 1); if (m.size > cap) m.delete(m.keys().next().value); if (t >= 20000) { n++; h += hit; } } return h / n; };
  const H = {}; for (const g of [1, 2, 3, 4, 12]) { H[g] = hr(dist, g * 1024); c.near(H[g], lru(g * 1024), 1e-12, `LRU ${g} GiB`); }
  // 표본 분포: 순위 1이 1/H_N 비율로 나온다
  { let Hn = 0; for (let k = 1; k <= 50000; k++) Hn += 1 / k; const f0 = R.filter((x) => x === 0).length / R.length; c.near(f0, 1 / Hn, 0.005, "Zipf 1위 비율"); }
  c.ok((H[12] * 100).toFixed(1) === "80.5" && (H[2] * 100).toFixed(1) === "62.5", "80.5%, 62.5%");
  c.ok(((1 - H[12]) * 100).toFixed(1) === "19.5" && ((1 - H[2]) * 100).toFixed(1) === "37.5", "실패율 19.5% → 37.5%");
  c.ok(Math.round(2000 * (1 - H[12])) === 390 && Math.round(2000 * (1 - H[2])) === 750, "390번, 750번");
  c.ok(Math.round(2000 * (1 - H[12]) * 1.4 / 10) === 55 && Math.round(2000 * (1 - H[2]) * 1.4 / 10) === 105, "이용률 55%, 105%");
  c.ok(Math.round(H[12] * 100) === 80 && Math.round(H[2] * 100) === 62, "해볼 것 80% → 62%"); c.ok(Math.round((H[12] - H[2]) * 100) === 18, "18%p");
  c.has("적중률은 80.5%, SSD 읽기는 초당 390번, 이용률은 55%다", "본문"); c.has("적중률은 62.5%로 18%p", "본문"); c.has("19.5%에서 37.5%로", "본문"); c.has("초당 750번, 이용률은 105%", "본문");
  c.has("80%에서 62%로", "해볼 것"); c.ok((50000 / 1024).toFixed(0) === "49", "49 GiB"); c.has("약 49 GiB", "해볼 것");
  // 사건 단위 시뮬레이션: 그림 20-3과 본문
  const base = { lambda: 2000, cpuMs: 3, cores: 8, threads: 64, readMs: 1.4, dur: 20000, warm: 2000, seed: 1 }, sim = (g, extra) => inc(Object.assign({}, base, { miss: 1 - H[g] }, extra || {}));
  const N = sim(12), X = sim(2);
  c.ok(Math.round(N.cpu * 100) === 75 && Math.round(N.ssd * 100) === 53 && (N.R + N.D).toFixed(1) === "8.3" && N.B.toFixed(1) === "8.3" && N.p99.toFixed(0) === "17", "평소 75%, 53%, 8.3, 8.3, 17 ms");
  c.ok(Math.round(X.cpu * 100) === 71 && Math.round(X.ssd * 100) === 100 && (X.R + X.D).toFixed(1) === "61.6" && X.B.toFixed(1) === "61.6" && X.p50.toFixed(0) === "367" && X.p99.toFixed(0) === "882", "사고 71%, 100%, 61.6, 61.6, 367, 882 ms");
  c.ok((X.p99 / N.p99) > 50, "p99 50배 넘게");
  // SSD 이용률과 처리량이 맞는지(리틀 법칙과 같은 꼴: 이용률 = 읽기 수 × 1.4 ms)
  c.near(N.ssd, 2000 * (1 - H[12]) * 0.0014, 0.02, "평소 SSD 이용률 = 390 × 1.4 ms");
  // 리틀: 부하 61.6 / 2000 = 30.8 ms, R 6.4 → 3.2 ms, D → 약 28 ms
  c.ok(X.R.toFixed(1) === "6.4" && Math.round(((X.R + X.D) / 2000) * 1000) === 31 && ((X.R / 2000) * 1000).toFixed(1) === "3.2" && Math.round((X.D / 2000) * 1000) === 28, "31 ms, 3.2 ms, 28 ms");
  c.has("부하는 61.6, 바쁜 스레드는 64개 중 61.6개다", "본문"); c.has("평균 약 31 ms", "본문"); c.has("CPU 쪽(R 6.4)은 3.2 ms, 나머지 약 28 ms", "본문"); c.has("p50 367 ms, p99 882 ms", "본문");
  c.has("CPU 이용률은 71%로 평소(75%)와", "본문");
  ["75%", "53%", "8.3 / 64", "17 ms", "71%", "100%", "61.6 / 64", "882 ms"].forEach((s) => c.ok(c.html.includes(`>${s}</text>`), "그림 20-3 " + s));
  // 막대 길이: 이용률 100% = 200, 부하·스레드 64 = 200, p99 1초 = 200
  const W = (x, y) => new RegExp(`<rect x="${x}" y="${y}" width="([\\d.]+)"`).exec(c.html)[1] * 1;
  [[140, 48, N.cpu * 200], [140, 96, N.ssd * 200], [140, 144, ((N.R + N.D) / 64) * 200], [140, 192, (N.B / 64) * 200], [140, 240, N.p99 / 5],
   [500, 48, X.cpu * 200], [500, 96, X.ssd * 200], [500, 144, ((X.R + X.D) / 64) * 200], [500, 192, (X.B / 64) * 200], [500, 240, X.p99 / 5]].forEach(([x, y, v]) => c.near(W(x, y), v, 1, `그림 20-3 막대 ${x},${y}`));
  // 3 GiB까지는 버티고(p99 < 200 ms) 2 GiB에서 무너진다, 스레드 수를 바꿔도 p99는 크게 나아지지 않는다
  const g3 = sim(3), g4 = sim(4); c.ok(g3.p99 < 200 && g4.p99 < g3.p99 && X.p99 > 200, "3 GiB 버팀, 2 GiB 붕괴"); c.has("3 GiB까지는 버티다가 2 GiB에서 무너진다", "해볼 것");
  const t256 = sim(2, { threads: 256 }), t32 = sim(2, { threads: 32 });
  c.ok(t256.p99 > 0.9 * X.p99 && t256.R + t256.D > 3 * (X.R + X.D), "256개: p99 그대로, 부하만 커짐"); c.ok(t32.p99 > 0.9 * X.p99 && t32.p99 < 1.5 * X.p99, "32개: 비슷");
  c.ok(N.p99 < 20 && 4 > 3, "평소 p99 < 20 ms"); c.has("평소에는 20 ms가 안 되는 값이다", "도입");
  c.ok(Math.abs(750 / 390 - 2) < 0.1, "bi 평소의 두 배쯤");
  // 페이지 캐시 경보 기준 4 GiB는 버틴 3 GiB보다 위
  c.has("페이지 캐시가 4 GiB 아래로 떨어지면 경보", "고치기");
}

// ---------------- free -m, vmstat 예시가 서로 맞는지 ----------------
c.ok(13690 + 210 + 1969 === 15869, "free -m: used + free + buff/cache = total");
c.ok(Math.round((10240 + 2006016) / 1024) === 1969 && Math.round(215040 / 1024) === 210, "vmstat buff + cache = free -m buff/cache");
c.ok(13690 / 1024 > 13 && 1969 / 1024 < 2, "13 GiB 넘고, 2 GiB 가까이");
c.done();
