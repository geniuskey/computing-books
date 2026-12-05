/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 21장 분석용 데이터베이스: 본문 숫자(행·열 저장 I/O, 압축 크기, 존 맵, 벡터화 모형, ROLLUP·CUBE 결과, 구체화 뷰 비용),
   그림 21-2·21-3의 값, 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다. */
const { DB, check } = require("./lib/chapter.cjs");
const c = check("olap");
const fn = (n, d) => c.fn(n, d);
const ko = (x) => x.toLocaleString("en-US");
const scanCost = fn("scanCost"), genColumn = fn("genColumn"), rleRuns = fn("rleRuns"), bitsFor = fn("bitsFor");
const encodeSizes = fn("encodeSizes", ["bitsFor", "rleRuns"]), genDates = fn("genDates"), zoneMaps = fn("zoneMaps");
const zoneScan = fn("zoneScan", ["zoneMaps"]), zoneMustRead = fn("zoneMustRead"), zoneProblem = fn("zoneProblem", ["zoneMustRead"]);
const judgeZone = fn("judgeZone", ["zoneMustRead"]), vecCost = fn("vecCost"), groupingSets = fn("groupingSets"), mvCost = fn("mvCost");

/* ---- 책다락 기준 숫자 ---- */
["30,000건", "초당 주문 40건", "24,000,000건", "48,000,000행", "4,800만 행"].forEach((s) => c.has(s, "책다락 기준"));

/* ---- 행 저장 vs 열 저장 ---- */
const N = 48e6, C = 20, W = 8, P = 8192;
const r3 = scanCost(N, C, 3, W, P), r1 = scanCost(N, C, 1, W, P);
c.eq(C * W, 160, "행 너비");
c.has("⌊8,192 / 160⌋ = 51", "페이지당 행");
c.eq(r3.rpp, 51, "rpp");
c.has(`${ko(r3.rowPages)}페이지(약 7.7 GB)`, "행 저장 페이지");
c.near(r3.rowBytes / 1e9, 7.7, 0.05, "행 저장 GB");
c.eq(r3.vpp, 1024, "열 페이지당 값"); c.has("1,024개 값", "1024");
c.has(`${ko(r3.perCol)}페이지이므로 3열이면 ${ko(r3.colPages)}페이지(약 1.15 GB)`, "열 저장 페이지");
c.near(r3.colBytes / 1e9, 1.15, 0.005, "열 저장 GB");
c.near(r3.rowPages / r3.colPages, 6.7, 0.05, "6.7배"); c.has("약 6.7배 적다", "6.7배");
c.has("7.7초와 1.15초", "시간"); c.near(r3.rowBytes / 1e9, 7.7, 0.05, "7.7초"); c.near(r3.colBytes / 1e9, 1.15, 0.005, "1.15초");
c.has("20페이지를 읽어야 한다", "한 건 조회"); c.eq(r3.pointCol, 20, "pointCol");
c.has("0.1 ms와 2 ms", "한 건 시간"); c.near(20 * 0.1, 2, 1e-9, "2 ms");
// 예측: 열 하나
c.has(`941,177 / 46,875 ≈ ${(r1.rowPages / r1.colPages).toFixed(1)}`, "열 하나 비율"); c.eq(r1.colPages, 46875, "열 하나 페이지");
// 독립 계산: 바이트를 직접 채우는 방식
{
  const fill = (rowBytes) => { let pages = 0, used = P, rows = 0; for (let i = 0; i < 2000; i++) { if (used + rowBytes > P) { pages++; used = 0; } used += rowBytes; rows++; } return pages; };
  c.eq(scanCost(2000, C, 3, W, P).rowPages, fill(160), "행 저장 페이지 독립 계산");
  c.eq(scanCost(2000, C, 3, W, P).colPages, 3 * fill(8), "열 저장 페이지 독립 계산");
  c.eq(scanCost(0, 5, 2, W, P).colPages, 0, "행 0개");
  c.ok(scanCost(10, 2000, 1, W, P).rpp === 1, "행이 페이지보다 커도 1행");
}
// 퀴즈 1: 40열 중 4열 → 약 10분의 1(조금 더)
{ const q = scanCost(N, 40, 4, W, P); c.ok(q.rowPages / q.colPages > 10 && q.rowPages / q.colPages < 10.5, "퀴즈 1 비율"); }

/* ---- 그림 21-2: 주문 101~104 금액 ---- */
{
  const db = DB.sample();
  const r = DB.sql("SELECT o.order_id, o.ordered_at, o.status, SUM(oi.qty * oi.unit_price) FROM orders o JOIN order_items oi ON oi.order_id = o.order_id WHERE o.order_id <= 104 GROUP BY o.order_id, o.ordered_at, o.status ORDER BY o.order_id", db);
  c.eq(r.rows.map((x) => [x[0], x[1].slice(5), x[2], x[3]]), [[101, "01-05", "shipped", 35000], [102, "01-09", "shipped", 78000], [103, "01-14", "shipped", 60000], [104, "01-22", "cancelled", 22000]], "그림 21-2 값");
  r.rows.forEach((x) => c.ok(c.html.includes(`>${x[3]}</text>`) && c.html.includes(`>${x[1].slice(5)}</text>`), "그림 21-2 글자 " + x[0]));
}

/* ---- 압축: status 1,000,000행 ---- */
{
  const p = [0.85, 0.10, 0.05], len = [7, 4, 9], n = 1e6;
  const avg = p.reduce((a, x, i) => a + x * len[i], 0);
  c.near(avg, 6.8, 1e-9, "평균 6.8바이트"); c.has("평균 6.8바이트, 모두 6,800,000바이트", "원래 크기");
  const dict = (n * 2) / 8 + 20;
  c.has("1,000,000 × 2 / 8 = 250,000바이트에 사전 20바이트", "사전"); c.eq(len.reduce((a, b) => a + b), 20, "사전 20바이트");
  c.near((avg * n) / dict, 27, 0.5, "약 27배"); c.has("약 27배 작다", "27배");
  c.has("15바이트에 사전 20바이트를 더해 35바이트", "정렬 RLE"); c.eq(3 * 5 + 20, 35, "35바이트");
  const q = 1 - p.reduce((a, x) => a + x * x, 0);
  c.near(q, 0.265, 1e-12, "0.265"); c.has("1 − (0.85² + 0.10² + 0.05²) = 0.265", "다를 확률");
  const runs = 1 + (n - 1) * q;
  c.near(runs, 265000, 1, "런 265,000"); c.has("런이 약 265,000개", "런 수"); c.has("약 1,325,000바이트", "RLE 크기"); c.eq(265000 * 5, 1325000, "RLE 바이트");
  c.ok(1325000 / dict > 5 && 1325000 / dict < 6, "다섯 배 넘게"); c.has("다섯 배 넘게 크다", "5배");
  // 시뮬레이터 함수로 다시: 생성한 1,000,000행의 실제 크기가 기댓값 근처인가
  const g = genColumn("status", n, 7), s = encodeSizes(g.vals, g);
  c.ok(Math.abs(s.raw / 6.8e6 - 1) < 0.01, "생성한 status 원래 크기"); c.eq(s.dict, 250020, "생성한 status 사전 크기"); c.ok(Math.abs(s.runs / 265000 - 1) < 0.01, "생성한 status 런 수 " + s.runs);
  const sorted = g.vals.slice().sort(), s2 = encodeSizes(sorted, g);
  c.eq([s2.runs, s2.rle], [3, 35], "정렬 후 런 3개, 35바이트");
  // 압축 4배 가정
  c.eq(Math.ceil(140625 / 4), 35157, "35,157페이지"); c.has("약 35,157페이지로 줄어 1 GB/s에서 약 0.29초", "압축 후");
  c.near((35157 * 8192) / 1e9, 0.29, 0.005, "0.29초");
}

/* ---- 그림 21-3 ---- */
{
  const db = DB.sample();
  const st = DB.sql("SELECT status FROM orders WHERE order_id BETWEEN 117 AND 128 ORDER BY order_id", db).rows.map((x) => x[0]);
  c.eq(st.length, 12, "status 12개");
  const s = encodeSizes(st, { str: true });
  c.eq([s.distinct, s.dictBits, Math.ceil((12 * s.dictBits) / 8), s.runs], [3, 2, 3, 4], "그림 21-3 사전·런");
  c.eq(rleRuns(st.slice().sort()), 3, "정렬하면 런 3개");
  c.has("12 × 2비트 = 24비트 = 3바이트", "그림 사전"); c.has("런 4개", "그림 런"); c.has("런은 4개(정렬하면 3개)", "캡션 런");
  const codes = st.map((v) => ["cancelled", "paid", "shipped"].indexOf(v));
  c.ok(c.html.includes(`>(${codes[0]}, 2)</text>`) && c.html.includes(">(2, 7)</text>") && c.html.includes(">(2, 9)</text>"), "그림 런 칸");
  const pr = DB.sql("SELECT unit_price FROM order_items", db).rows.slice(0, 8).map((x) => x[0]);
  c.eq(pr, [20000, 15000, 28000, 28000, 32000, 22000, 20000, 35000], "unit_price 앞 8행");
  const base = Math.min(...pr), mx = Math.max(...pr) - base, sp = encodeSizes(pr, { width: 4 });
  c.eq([base, mx, sp.forBits, Math.ceil((8 * sp.forBits) / 8)], [15000, 20000, 15, 15], "그림 21-3 비트 패킹");
  c.has("가장 큰 차이 20000 → 15비트면 충분하다: 8 × 15 = 120비트 = 15바이트 (원래 32바이트)", "그림 FOR");
  c.has("기준값 15000을 빼면 가장 큰 값이 20000이라 15비트씩, 모두 15바이트", "캡션 FOR");
  const ds = DB.sql("SELECT ordered_at - DATE '2025-01-01' FROM orders WHERE order_id <= 108 ORDER BY order_id", db).rows.map((x) => x[0]);
  const del = ds.slice(1).map((v, i) => v - ds[i]), sd = encodeSizes(ds, { width: 4 });
  c.eq(del, [4, 5, 8, 6, 6, 4, 7], "날짜 차이"); c.eq(sd.deltaBits, 3, "델타 3비트");
  c.has("차이 4, 5, 8, 6, 6, 4, 7에서 최솟값 4을 빼면 0, 1, 4, 2, 2, 0, 3 → 3비트씩", "그림 델타");
  c.has("차이가 4~8일이라 최솟값 4를 빼면 3비트씩", "캡션 델타");
  // 파이썬 예제의 출력
  const rle = (v) => { const out = []; v.forEach((x) => { if (out.length && out[out.length - 1][0] === x) out[out.length - 1][1]++; else out.push([x, 1]); }); return out; };
  c.eq(rle(["s", "s", "c", "s"]), [["s", 2], ["c", 1], ["s", 1]], "파이썬 rle"); c.has("[['s', 2], ['c', 1], ['s', 1]]", "파이썬 출력");
  c.eq([15000, (35000 - 15000).toString(2).length], [15000, bitsFor(20000)], "파이썬 for_bits"); c.has("(15000, 15)", "파이썬 출력 2");
}
/* ---- 압축 함수 독립 검사 ---- */
{
  const bitLen = (x) => { let b = 0; while (x > 0) { b++; x = Math.floor(x / 2); } return b; };
  for (let x = 0; x <= 70000; x++) if (bitsFor(x) !== bitLen(x)) { c.ok(false, "bitsFor " + x); break; }
  c.ok(true, "bitsFor = 비트 길이(0~70000)");
  const r = DB.rng(11);
  for (let t = 0; t < 200; t++) {
    const n = r.int(30), v = Array.from({ length: n }, () => r.int(4));
    let runs = 0; v.forEach((x, i) => { if (i === 0 || x !== v[i - 1]) runs++; });
    if (rleRuns(v) !== runs) c.ok(false, "rleRuns");
    const s = encodeSizes(v, { width: 4 });
    if (n && s.for !== 4 + Math.ceil((n * bitLen(Math.max(...v) - Math.min(...v))) / 8)) c.ok(false, "for 크기");
  }
  c.ok(true, "rleRuns·encodeSizes 무작위 200개");
  const e0 = encodeSizes([], { width: 4 });
  c.ok([e0.raw, e0.dict, e0.rle].every((x) => x === 0) && e0.for === null, "빈 열");
  const oid = genColumn("orderid", 1000, 1), so = encodeSizes(oid.vals, oid);
  c.eq([so.deltaBits, so.delta], [0, 16], "order_id 델타 0비트");
  ["status", "category", "qty", "price", "date", "orderid"].forEach((k) => { [1, 1000, 100000].forEach((n) => { const g = genColumn(k, n, 2), s = encodeSizes(g.vals, g); c.ok(Object.values(s).every((x) => x === null || Number.isFinite(x)), `유한 ${k} ${n}`); }); });
  const t0 = Date.now(); const g = genColumn("price", 1e6, 1); encodeSizes(g.vals, g); c.ok(Date.now() - t0 < 1500, "100만 행 계산 시간");
  const pr = genColumn("price", 10000, 3), sp = encodeSizes(pr.vals, pr);
  c.eq([sp.distinct, sp.dictBits, sp.forBits], [31, 5, 15], "unit_price 사전 5비트, 비트 패킹 15비트(시뮬레이터 설명)");
}

/* ---- 존 맵 ---- */
{
  c.eq(48e6 / 10000, 4800, "블록 4,800개"); c.has("블록이 4,800개다", "블록 수"); c.eq(4800 / 24, 200, "한 달 200블록"); c.has("약 200개 블록", "200"); c.has("약 4,600개를 건너뛴다", "4600");
  const n = 12000, bs = 250, DPM = 730 / 24;
  c.eq(n / bs, 48, "48블록"); c.has("48블록 중 2~4블록", "시뮬레이터 설명");
  const rng = (a, l) => [Math.round((a - 1) * DPM), Math.round((a - 1 + l) * DPM) - 1];
  const vs = genDates(n, "sorted", 3);
  for (let a = 1; a <= 24; a++) { const [lo, hi] = rng(a, 1), r = zoneScan(vs, bs, lo, hi); c.ok(r.read >= 2 && r.read <= 4, `정렬 한 달 ${a}월 ${r.read}블록`); }
  const vm = genDates(n, "mostly", 3), rm = zoneScan(vm, bs, ...rng(18, 1));
  c.ok(rm.read >= 0.9 * 48, "거의 정렬도 대부분 읽음 " + rm.read);
  c.has("블록 하나에 행이 250개이고 그중 약 10%인 25개", "예측 설명");
  for (const mode of ["sorted", "mostly", "random"]) for (let seed = 1; seed < 6; seed++) {
    const v = genDates(n, mode, seed);
    c.ok(v.slice().sort((a, b) => a - b).join() === vs.slice().sort((a, b) => a - b).join(), "genDates는 같은 값의 순서만 바꾼다");
    const [lo, hi] = rng(1 + seed * 3, seed), r = zoneScan(v, bs, lo, hi);
    let brute = 0; v.forEach((x) => { if (x >= lo && x <= hi) brute++; });
    c.eq(r.matches, brute, "존 맵 결과는 전체 스캔과 같다");
    r.zones.forEach((z, i) => { let m = 0; for (let j = z.from; j < z.to; j++) if (v[j] >= lo && v[j] <= hi) m++; if (r.state[i] === "skip" && m) c.ok(false, "건너뛴 블록에 맞는 행"); });
    const fr = zoneScan(v, bs, 0, 729); c.eq(fr.read, 48, "24개월 전체는 모두 읽음");
  }
  // 퀴즈 3
  const zs = [[10000, 18000], [15000, 30000], [31000, 42000], [5000, 9000], [20000, 25000]];
  c.eq(zs.filter((z) => zoneMustRead({ p: z }, [{ col: "p", op: "between", v: 26000, v2: 30000 }])).length, 1, "퀴즈 3");
}
/* ---- 직접 해보기: zoneMustRead를 격자 전수 탐색과 비교 ---- */
{
  const sat = (d, p, preds) => preds.every((q) => { const x = q.col === "d" ? d : p; return q.op === ">=" ? x >= q.v : q.op === "<" ? x < q.v : q.op === "between" ? x >= q.v && x <= q.v2 : x === q.v; });
  let probs = 0, nontrivial = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const pb = zoneProblem(seed); probs++;
    const need = pb.zones.filter((z) => zoneMustRead(z, pb.preds)).length; if (need >= 2 && need <= 6) nontrivial++;
    pb.zones.forEach((z) => {
      let any = false;
      for (let d = z.d[0]; d <= z.d[1] && !any; d++) for (let p = z.p[0]; p <= z.p[1] && !any; p += 500) if (sat(d, p, pb.preds)) any = true;
      if (!any && sat(z.d[0], z.p[1], pb.preds)) any = true;
      if (any !== zoneMustRead(z, pb.preds)) c.ok(false, `zoneMustRead 시드 ${seed}`);
    });
    const j = judgeZone(pb, pb.zones.map((z) => zoneMustRead(z, pb.preds)));
    if (!j.ok) c.ok(false, "정답을 고르면 맞아야 한다");
    const flip = pb.zones.map((z, i) => (i === 0 ? !zoneMustRead(z, pb.preds) : zoneMustRead(z, pb.preds)));
    if (judgeZone(pb, flip).wrong.join() !== "0") c.ok(false, "하나 틀리면 그 블록만 틀린다");
    pb.zones.forEach((z) => { if (!(z.d[0] <= z.d[1] && z.p[0] <= z.p[1] && z.d[0] >= 1 && z.d[1] <= 365)) c.ok(false, "존 구간이 올바르다"); });
  }
  c.ok(nontrivial === probs, `새 문제는 읽을 블록이 2~6개 (${nontrivial}/${probs})`);
}

/* ---- 벡터화 모형 ---- */
{
  const o = (B) => ({ N: 48e6, ops: 4, batch: B, call: 10, work: 1, cols: 3, w: 8, cache: 1048576, miss: 2 });
  const a = vecCost(o(1)), b = vecCost(o(1024));
  c.eq(a.perRow, 44, "44 ns"); c.has("4 × (10 + 1) = 44 ns, 모두 약 2.1초", "한 행씩"); c.near(a.total, 2.1, 0.05, "2.1초");
  c.near(b.perRow, 4.04, 0.005, "4.04 ns"); c.has("행당 약 4.04 ns로 약 0.19초, 약 11배", "벡터화"); c.near(b.total, 0.19, 0.005, "0.19초"); c.near(a.total / b.total, 11, 0.2, "11배");
  c.eq(Math.floor(1048576 / 24), 43690, "43,690"); c.has("B × 24바이트이므로 B가 43,690을 넘으면", "캐시 넘침");
  c.ok(!vecCost(o(43690)).spill && vecCost(o(43691)).spill, "넘침 경계"); c.ok(vecCost(o(65536)).spill && !vecCost(o(32768)).spill, "65,536에서 넘침(시뮬레이터 설명)");
  c.eq(a.calls, 4 * 48e6, "호출 수"); c.eq(b.calls, 4 * Math.ceil(48e6 / 1024), "묶음 호출 수");
  for (let e = 0; e <= 17; e++) { const r = vecCost(Object.assign(o(2 ** e), { ops: 8, cols: 16, call: 50 })); if (!Number.isFinite(r.perRow) || !Number.isFinite(r.total)) c.ok(false, "유한"); }
  c.ok(true, "벡터화 모형은 모든 값에서 유한");
}

/* ---- ROLLUP·CUBE ---- */
{
  const db = DB.sample(), QE = "EXTRACT(QUARTER FROM o.ordered_at)";
  const q = (gb, extra = "") => DB.sql(`SELECT ${QE} AS q, m.grade, SUM(oi.qty * oi.unit_price) AS sales${extra} FROM order_items oi JOIN orders o ON o.order_id = oi.order_id JOIN members m ON m.member_id = o.member_id WHERE o.status <> 'cancelled' GROUP BY ${gb} ORDER BY q, m.grade`, db);
  const text = q("ROLLUP(q, m.grade)", ", GROUPING(m.grade) AS g");
  c.ok(text.ok, "본문 ROLLUP 질의 실행");
  const shown = [[1, "골드", 395000, 0], [1, "실버", 131500, 0], [1, "일반", 147500, 0], [1, null, 674000, 1], [2, "골드", 375000, 0], [2, "실버", 179000, 0], [2, "일반", 130000, 0], [2, null, 684000, 1], [null, null, 1358000, 1]];
  c.eq(text.rows, shown, "본문 ROLLUP 결과표");
  shown.forEach((r) => c.ok(c.html.includes(`<td class="num">${r[2]}</td>`), "결과표 " + r[2]));
  const plain = q(`${QE}, m.grade`), cube = q(`CUBE(${QE}, m.grade)`);
  c.eq([plain.rowCount, text.rowCount, cube.rowCount], [6, 9, 12], "6·9·12행");
  c.has("보통의 GROUP BY는 6행, ROLLUP은 분기 소계 2행과 총계 1행을 더해 9행, CUBE는 등급 소계 3행(골드 770000, 실버 310500, 일반 277500)까지 더해 12행", "본문 행 수");
  const sub = cube.rows.filter((r) => r[0] === null && r[1] !== null).map((r) => [r[1], r[2]]);
  c.eq(sub, [["골드", 770000], ["실버", 310500], ["일반", 277500]], "등급 소계");
  c.eq([groupingSets("plain", 2), groupingSets("rollup", 2), groupingSets("cube", 2), groupingSets("cube", 3), groupingSets("rollup", 3), groupingSets("sets", 2)], [1, 3, 4, 8, 4, 3], "묶음 집합 수");
  c.has("열 셋을 CUBE로 묶으면 묶음 집합이 8개다", "CUBE 3");
  // 시뮬레이터 프리셋: 세 차원 CUBE의 서로 다른 GROUPING 값 = 8
  const r3 = DB.sql(`SELECT ${QE} AS q, m.grade, o.status, SUM(oi.qty * oi.unit_price) AS sales, GROUPING(${QE}, m.grade, o.status) AS g FROM order_items oi JOIN orders o ON o.order_id = oi.order_id JOIN members m ON m.member_id = o.member_id GROUP BY CUBE(${QE}, m.grade, o.status) ORDER BY q, grade, status`, db);
  c.ok(r3.ok, "세 차원 CUBE 실행"); c.eq(new Set(r3.rows.map((r) => r[4])).size, 8, "GROUPING 값 8가지");
  const rs = DB.sql(`SELECT EXTRACT(MONTH FROM o.ordered_at) AS month, m.city, SUM(oi.qty * oi.unit_price) AS sales, GROUPING(EXTRACT(MONTH FROM o.ordered_at), m.city) AS g FROM order_items oi JOIN orders o ON o.order_id = oi.order_id JOIN members m ON m.member_id = o.member_id WHERE o.status <> 'cancelled' GROUP BY GROUPING SETS ((EXTRACT(MONTH FROM o.ordered_at)), (m.city), ()) ORDER BY month, city`, db);
  c.ok(rs.ok && new Set(rs.rows.map((r) => r[3])).size === 3, "GROUPING SETS 프리셋");
  c.eq(plain.stats.rowsScanned, cube.stats.rowsScanned, "읽은 행은 묶는 방법과 상관없다");
}

/* ---- 구체화 뷰 ---- */
{
  const m = mvCost({ qph: 120, uph: 1250, T: 15, scan: 2, small: 0.01, delta: 0.002 });
  c.eq(30000 / 24, 1250, "시간당 1,250건");
  c.near(m.onRead, 240, 1e-9, "240초"); c.has("120 × 2 = 240초", "매번 계산");
  c.near(m.full, 9.2, 1e-9, "9.2초"); c.has("4 × 2 + 120 × 0.01 = 9.2초", "전체 갱신");
  c.eq([m.staleAvg, m.staleMax], [7.5, 15], "낡음"); c.has("평균 7.5분, 최대 15분", "낡음 글자");
  c.near(m.incr, 3.7, 1e-9, "3.7초"); c.has("1,250 × 0.002 + 1.2 = 3.7초", "증분");
  const DEF = "SELECT EXTRACT(MONTH FROM o.ordered_at) AS month, COUNT(DISTINCT o.order_id) AS orders, SUM(oi.qty * oi.unit_price) AS sales FROM orders o JOIN order_items oi ON oi.order_id = o.order_id WHERE o.status <> 'cancelled' GROUP BY EXTRACT(MONTH FROM o.ordered_at)";
  const db = DB.sample();
  c.ok(DB.sql("CREATE VIEW v_monthly AS " + DEF + "; CREATE TABLE mv_monthly AS " + DEF, db).ok, "뷰와 표 만들기");
  const cmp = () => { const a = DB.sql("SELECT * FROM v_monthly ORDER BY month", db).rows, b = DB.sql("SELECT * FROM mv_monthly ORDER BY month", db).rows; return a.filter((r, i) => JSON.stringify(r) !== JSON.stringify(b[i])).length; };
  c.eq(cmp(), 0, "처음에는 같다");
  c.eq(DB.sql("SELECT * FROM v_monthly ORDER BY month", db).rows.map((r) => r[0]), [1, 2, 3, 4, 5, 6], "월 6행");
  c.ok(DB.sql("INSERT INTO orders VALUES (133, 4, '2025-06-30', 'paid'); INSERT INTO order_items SELECT 133, book_id, 1, price FROM books WHERE book_id = 3", db).ok, "주문 넣기");
  c.eq(cmp(), 1, "6월 한 행이 낡는다");
  c.ok(DB.sql("DELETE FROM mv_monthly; INSERT INTO mv_monthly " + DEF, db).ok, "REFRESH 흉내"); c.eq(cmp(), 0, "REFRESH 뒤 같다");
  c.ok(DB.sql("SELECT * FROM v_monthly", db).stats.rowsScanned > DB.sql("SELECT * FROM mv_monthly", db).stats.rowsScanned, "뷰가 더 많이 읽는다");
  [1, 240].forEach((T) => [1, 2000].forEach((qph) => { const x = mvCost({ qph, uph: 1250, T, scan: 2, small: 0.01, delta: 0.002 }); c.ok([x.onRead, x.full, x.incr, x.staleAvg].every(Number.isFinite), "유한"); }));
}
c.done();
