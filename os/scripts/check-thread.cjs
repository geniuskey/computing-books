/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("thread");
const MiB = 1048576, GiB = 1073741824;
const f = (v, d) => v.toFixed(d), L = (v) => v.toLocaleString("en-US");

// 4.1 공유: 스레드는 main의 메모리를 바꾸고 fork한 자식은 사본만 바꾼다
{
  const sr = c.fn("shareRun");
  const last = (m) => { const s = sr(m); return s[s.length - 1].spaces; };
  const th = last("thread"), fk = last("fork");
  c.ok(th.length === 1 && th[0].g === 1 && th[0].h === 10 && th[0].s === 100 && !("t" in th[0]), "스레드: 1, 10, 100, t는 사라진다");
  c.ok(fk.length === 1 && fk[0].g === 0 && fk[0].h === 0 && fk[0].s === 0, "fork: 0, 0, 0");
  // fork 중간 단계에서는 자식의 사본만 1, 10, 100이 된다
  const s = sr("fork"), mid = s[s.length - 2].spaces;
  c.ok(mid.length === 2 && mid[1].g === 1 && mid[1].h === 10 && mid[1].s === 100 && mid[0].g + mid[0].h + mid[0].s === 0, "fork 자식의 사본");
  c.has("스레드면 1, 10, 100이고 fork면 0, 0, 0이다", "시뮬레이터 안내");
}

// 4.1 썸네일: 40 ms씩이면 실행 흐름 하나로 초당 25장
c.ok(1000 / 40 === 25, "25장"); c.has("1초에 25장밖에", "본문 25장"); c.has("초당 25장이 200장", "이상적 8배");

// 4.2 스택 예약: 10,000 × 8 MiB
c.near(10000 * 8 * MiB / GiB, 78.1, 0.05, "78.1 GiB"); c.has("10,000 × 8 MiB ≈ 78.1 GiB", "본문 78.1");
c.ok(OS.bytes(2 ** 47) === "128 TiB", "128 TiB"); c.has("사용자 주소 공간이 128 TiB", "128 TiB 본문");

// 4.3 스레드 모델(시뮬레이터): 불변식과 닫힌 식
{
  const ms = c.fn("modelSim");
  for (const comp of [1, 2, 3, 5]) for (const io of [0, 1, 3, 6, 9, 12]) {
    const r = {}; for (const m of ["n1", "n1nb", "11", "mn"]) for (const k of [1, 2, 3, 4]) r[m + k] = ms(m, k, io, comp);
    for (const k of [1, 2, 3, 4]) {
      // N:1 블로킹은 I/O를 아무것도 겹치지 못하고, 코어를 늘려도 그대로다
      c.ok(r["n1" + k].end === 5 * (2 * comp + io), "N:1 블로킹 = 5 × (2·계산 + I/O)");
      // N:1 논블로킹은 코어 하나: 계산의 합보다 빠를 수 없다
      c.ok(r["n1nb" + k].end >= 10 * comp && r["n1nb" + k].end <= r["n1" + k].end, "N:1 논블로킹 범위");
      c.ok(r["11" + k].end === r["mn" + k].end, "1:1과 M:N은 같은 시각");
      c.ok(r["11" + k].kthreads === 5 && r["mn" + k].kthreads === Math.min(k, 5) && r["n1" + k].kthreads === 1, "커널 스레드 수");
      c.ok(r["11" + k].end >= Math.ceil(10 * comp / k) && r["11" + k].end >= 2 * comp + io, "1:1 하한");
      if (io === 0) c.ok(r["n1" + k].end === r["n1nb" + k].end, "I/O가 0이면 N:1 둘이 같다");
      for (const m of ["n1", "n1nb", "11", "mn"]) {
        const x = r[m + k];
        c.ok(x.work === 10 * comp, "work");
        x.seg.forEach((segs) => {
          const run = segs.filter((g) => g.s === "run").reduce((a, g) => a + g.b - g.a, 0);
          c.ok(run === 2 * comp, "스레드마다 실행 = 2·계산");
          const iot = segs.filter((g) => g.s === "io").reduce((a, g) => a + g.b - g.a, 0);
          c.ok(iot === io, "스레드마다 I/O 대기 = io");
          segs.forEach((g, j) => { if (j) c.ok(g.a === segs[j - 1].b, "구간이 이어진다"); });
        });
        // 어느 순간에도 실행 중인 스레드는 실행 슬롯 수 이하
        const slots = m === "n1" || m === "n1nb" ? 1 : k;
        for (let t = 0; t < x.end; t++) c.ok(x.seg.filter((segs) => segs.some((g) => g.s === "run" && g.a <= t && t < g.b)).length <= slots, "동시 실행 ≤ 슬롯");
        if (m === "n1nb" || m === "11") c.ok(x.end < 5000, "끝난다");
      }
    }
  }
  // 기본 화면: 계산 3, I/O 6. N:1 블로킹 60, 논블로킹 30, 1:1은 코어 2개에서 18
  c.eq([ms("n1", 2, 6, 3).end, ms("n1nb", 2, 6, 3).end, ms("11", 2, 6, 3).end, ms("n1", 4, 6, 3).end], [60, 30, 18, 60], "기본 화면 값");
  c.has("코어를 4개로 늘려도 끝나는 시각이 그대로다", "안내 ①");
}

// 4.4 암달
{
  const sp = c.fn("speedup"), bn = c.fn("bestN", ["speedup"]);
  for (const p of [0.5, 0.8, 0.9, 0.95, 0.99]) for (const n of [1, 2, 8, 16, 64, 1024]) {
    c.near(sp("amdahl", p, 0, n), OS.amdahl(p, n), 1e-12, "speedup = OS.amdahl");
    c.near(sp("usl", p, 0, n), OS.amdahl(p, n), 1e-12, "β = 0이면 USL = 암달");
    c.near(sp("gustafson", p, 0, n), (1 - p) + p * n, 1e-12, "구스타프슨");
  }
  const s8 = OS.amdahl(0.95, 8);
  c.near(s8, 5.93, 5e-3, "5.93"); c.has(`1 ÷ (0.05 + 0.95 ÷ 8) ≈ ${f(s8, 2)}배`, "본문 5.93");
  c.near(25 * s8, 148, 0.5, "148장"); c.has(`초당 25장이 약 ${Math.round(25 * s8)}장`, "본문 148");
  c.near(1 / 0.05, 20, 1e-9, "20배"); c.has("20배(= 1 ÷ 0.05)", "본문 20배");
  // 예측: 90%, 8 → 16 코어
  const a8 = OS.amdahl(0.9, 8), a16 = OS.amdahl(0.9, 16);
  c.has(`1 ÷ (0.1 + 0.9 ÷ 8) ≈ ${f(a8, 2)}배`, "4.71"); c.ok(Math.abs(a16 - 6.4) < 1e-12, "6.40은 정확히");
  c.has(`1 ÷ (0.1 + 0.9 ÷ 16) = ${f(a16, 2)}배`, "6.40");
  c.near(a16 / a8, 1.36, 5e-3, "1.36"); c.has(`6.40 ÷ 4.71 ≈ ${f(a16 / a8, 2)}이므로 ${Math.round((a16 / a8 - 1) * 100)}% 빨라질 뿐`, "36%");
  // 시뮬레이터 안내 ①: 코어 64개, p 95% → 99%
  c.near(OS.amdahl(0.95, 64), 15, 0.5, "약 15배"); c.near(OS.amdahl(0.99, 64), 39, 0.5, "약 39배");
  c.has("약 15배에서 약 39배로", "안내 ①");
  // USL 정점: α = 0.05, β = 0.001
  const peak = Math.sqrt(0.95 / 0.001);
  c.near(peak, 30.8, 0.05, "30.8"); c.has(`√(0.95 ÷ 0.001) ≈ ${f(peak, 1)}, 곧 코어 ${Math.round(peak)}개`, "본문 30.8");
  c.ok(bn("usl", 0.95, 0.001, 1024).n === 31, "정수 정점 31");
  c.ok(sp("usl", 0.95, 0.001, 64) < sp("usl", 0.95, 0.001, 31), "64개가 31개보다 느리다");
  // bestN은 연속 정점 √((1 − α)/β) 근처의 정수
  for (const p of [0.5, 0.8, 0.9, 0.95, 0.99]) for (const be of [0.0001, 0.0003, 0.001, 0.003, 0.01, 0.03]) {
    const b = bn("usl", p, be, 1024), x = Math.sqrt(p / be);
    if (x < 1023) c.ok(b.n === Math.floor(x) || b.n === Math.ceil(x), "USL 정점 = √(p/β) 근처 정수");
    c.ok(b.s >= sp("usl", p, be, b.n - 1 || 1) && (b.n === 1024 || b.s >= sp("usl", p, be, b.n + 1)), "정점");
  }
  c.ok(bn("amdahl", 0.95, 0, 1024).n === 1024, "암달은 단조 증가");
  // 퀴즈: 80%의 상한 5배
  c.near(1 / (1 - 0.8), 5, 1e-9, "5배"); c.has("S = 1 / (1 − p) = 1 / 0.2 = 5배", "퀴즈 5배");
}

// 그림 4-3: 좌표를 같은 식으로 다시 계산해 SVG와 맞춘다
{
  const X = (n) => 80 + Math.log2(n) * 66, Y = (s) => 300 - Math.log10(s) / 2 * 260, r1 = (v) => String(+v.toFixed(1));
  const polys = [...c.html.matchAll(/<polyline[^>]*style="stroke:var\(--c(\d)\)[^"]*" points="([^"]+)"/g)];
  c.ok(polys.length === 4, "곡선 4개");
  [0.5, 0.9, 0.95, 0.99].forEach((p, i) => {
    const want = OS.range(41, (k) => 2 ** (k / 4)).map((n) => r1(X(n)) + "," + r1(Y(OS.amdahl(p, n)))).join(" ");
    c.eq(polys[i][2], want, `그림 4-3 p = ${p}`); c.ok(polys[i][1] === String(i + 1), "색 순서");
    c.has(`p = ${Math.round(p * 100)}%: ${f(OS.amdahl(p, 1024), 1)}배`, "끝 라벨");
  });
  c.ok(c.html.includes(`d="M80,300 ${r1(X(100))},${r1(Y(100))}"`), "이상선: (1,1)에서 (100,100)까지");
  for (const [s, y] of [[2, 260.9], [5, 209.1], [10, 170], [20, 130.9], [50, 79.1], [100, 40]]) c.ok(r1(Y(s)) === String(y) && c.html.includes(`M80 ${y} H740`), `가로 눈금 ${s}`);
  for (const n of [4, 16, 64, 256, 1024]) c.ok(c.html.includes(`M${X(n)} 30 V300`), `세로 눈금 ${n}`);
  c.has(`1,024개 코어로 ${Math.floor(OS.amdahl(0.99, 1024))}배`, "캡션 91배");
}

// 4.5 스레드 풀: C = 3 ms, W = 27 ms, 코어 8개
{
  const C = 0.003, W = 0.027;
  c.has(`1 ÷ 0.030 ≈ ${Math.round(1 / (C + W))}건`, "33건");
  const cap16 = 16 / (C + W);
  c.has(`16 ÷ 0.030 ≈ ${Math.floor(cap16)}건이 한계`, "533건");
  c.near(533 * 3 / 1000 / 8, 0.2, 2e-3, "20%"); c.has("533 × 3 ms ÷ 8 = 20%", "본문 20%"); c.has("CPU는 80%가 놀고", "80% 유휴");
  c.near(2000 * (C + W), 60, 1e-9, "L = 60"); c.has("L = 2,000 × 0.030 = 60개", "그림 4-4 캡션");
  c.has(`8 ÷ 3 ms ≈ ${L(Math.round(8 / C))}건/초`, "그림 4-4 코어 상한");
  const goetz = 8 * 1 * (1 + 27 / 3);
  c.ok(goetz === 80, "괴츠 80"); c.has("8 × 1 × (1 + 27/3) = 80개", "본문 80");
  c.near(80 / (C + W), 8 / C, 1e-9, "80개면 코어 상한과 정확히 만난다");
  c.has(`80 ÷ 0.030 ≈ ${L(Math.round(80 / (C + W)))}건`, "2,667"); c.has(`8 ÷ 0.003 ≈ ${L(Math.round(8 / C))}건`, "2,667 코어");
  // 퀴즈: C = 2, W = 18, 코어 4
  c.ok(4 * 1 * (1 + 18 / 2) === 40, "퀴즈 40"); c.has("4 × 1 × (1 + 18/2) = 40", "퀴즈 본문");
  c.near(4 * 2 / 20 / 4, 0.1, 1e-12, "스레드 4개면 CPU 10%만"); c.has("4개면 CPU가 90% 놀고", "퀴즈 90%");

  // 시뮬레이터: 해석적 상한과 리틀의 법칙
  const ps = c.fn("poolSim"), NS = [4, 8, 16, 24, 32, 48, 64, 80, 96, 128, 192, 256];
  for (const seed of [1, 2, 3]) {
    for (const lam of [500, 1500, 2000, 2800]) for (const io of [0, 0.027, 0.06]) for (const N of [4, 16, 64, 256]) {
      const r = ps({ lambda: lam, cpu: C, io, threads: N, cores: 8, T: 2, seed }), cap = Math.min(lam, N / (C + io), 8 / C);
      c.ok(r.thr <= cap * 1.25 + 30, "처리량 ≤ 상한(잡음 허용)");
      c.ok(r.util > 0 && r.util <= 1 + 1e-9, "이용률 범위");
      c.ok(r.lat.every((x) => x > 0), "지연 > 0");
      if (cap < lam * 0.7) c.ok(r.thr >= cap * 0.75, "포화되면 상한 근처");
    }
    // 부하가 가볍고 풀이 넉넉하면 평균 응답 시간 ≈ C + W
    const lo = ps({ lambda: 100, cpu: C, io: 0.027, threads: 256, cores: 8, T: 20, seed });
    c.near(OS.mean(lo.lat), 30, 3, "가벼운 부하의 평균 = C + W");
    c.near(lo.thr, 100, 15, "가벼운 부하의 처리량 = λ");
  }
  // 예측과 안내의 주장(시드 1·2)
  for (const seed of [1, 2]) {
    const r16 = ps({ lambda: 2000, cpu: C, io: W, threads: 16, cores: 8, T: 2, seed });
    c.near(r16.thr, 533, 60, "16개 → 약 533건"); c.near(r16.util, 0.2, 0.04, "16개 → CPU 약 20%"); c.ok(r16.p99 > 1000, "p99가 수 초");
    const w0 = ps({ lambda: 2000, cpu: C, io: 0, threads: 8, cores: 8, T: 2, seed });
    c.near(w0.thr, 2000, 80, "W = 0이면 8개로 충분");
    const big = ps({ lambda: 2800, cpu: C, io: W, threads: 256, cores: 8, T: 2, seed });
    c.ok(big.thr < 2800 * 0.97 && big.thr <= 8 / C * 1.03 && big.util > 0.95, "λ ≥ 2,700이면 코어가 상한");
  }
  c.ok(8 / C < 2700, "2,700 > 코어 상한"); c.has("λ를 2,700 이상으로 올리면", "안내 ④"); c.has("W를 0으로 줄이면 스레드 8개면 충분하다", "안내 ③");
}

// 4.6 이벤트 루프
{
  c.ok(200 * 0.04 === 8, "8건"); c.has("200 × 0.04 = 8건", "본문 8건");
  const ls = c.fn("loopSim");
  for (const seed of [7, 8, 9]) {
    for (const lam of [100, 200, 300]) {
      const o = { lambda: lam, heavy: 0, heavyMs: 40, T: 20, seed, workers: 4 };
      const a = ls({ ...o, mode: "inline" }), b = ls({ ...o, mode: "offload" });
      c.eq(a.lat, b.lat, "썸네일 0%면 두 곡선이 겹친다");
      c.ok(a.p50 >= 21 - 1e-9 && a.p50 < 23, "일반 요청 ≥ 0.5 + 20 + 0.5 ms");
      c.near(a.util, lam * 2 * 0.0005, 0.02, "루프 이용률 = λ × 1 ms");
    }
    // 2%만 섞어도 직접 계산의 p99가 크게 늘고, 넘기면 그대로
    const o = { lambda: 200, heavy: 0.02, heavyMs: 40, T: 20, seed, workers: 4 };
    const a = ls({ ...o, mode: "inline" }), b = ls({ ...o, mode: "offload" });
    c.ok(a.p99 > 2 * b.p99 && b.p99 < 25 && a.util < 0.5, "2% 섞으면 꼬리가 길어지고 루프는 대부분 논다");
    // 10%, 작업자 1개: 썸네일 중앙값이 두 배 넘게
    const w1 = ls({ ...o, heavy: 0.1, workers: 1, mode: "offload" }), w4 = ls({ ...o, heavy: 0.1, workers: 4, mode: "offload" });
    c.ok(w1.hp50 > 2 * w4.hp50 && w1.p99 < 25, "작업자 1개면 썸네일이 줄을 선다");
  }
  c.has("썸네일 비율을 10%로 올린 채 작업자 스레드를 1개로", "안내 ③");
}

c.done();
