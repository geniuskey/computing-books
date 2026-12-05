/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 11장 인덱스 설계: 본문 숫자, 그림 11-2, 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node database/scripts/check-indexdesign.cjs --print   그림 SVG 안쪽과 주요 숫자를 출력한다 */
const { DB, check } = require("./lib/chapter.cjs");
const c = check("indexdesign");
const fn = (n, d) => c.fn(n, d);
const devTimes = fn("devTimes"), scanCost = fn("scanCost", ["devTimes"]), breakEven = fn("breakEven", ["devTimes", "scanCost"]);
const expectedPages = fn("expectedPages"), touchedPages = fn("touchedPages"), compRows = fn("compRows"), condOk = fn("condOk");
const compositeScan = fn("compositeScan", ["condOk"]), coverCost = fn("coverCost", ["devTimes"]);
const sargConjuncts = fn("sargConjuncts"), sargOne = fn("sargOne"), sargPlan = fn("sargPlan");
const writeSim = fn("writeSim"), writeTheory = fn("writeTheory");
const PK = ["devTimes", "pickStats", "condSel", "queryCost", "workloadCost", "pickTemplates", "idxLabel"];
const pickStats = fn("pickStats"), queryCost = fn("queryCost", ["devTimes", "condSel"]), idxLabel = fn("idxLabel");
const pickProblem = fn("pickProblem", PK), judgePick = fn("judgePick", ["idxLabel"]);
const has = (s, l) => c.has(s, l);
const commas = (x) => x.toLocaleString("en-US");

/* 그림 11-2: (member_id, ordered_at) 인덱스 항목 16개와 조건의 구간 */
function fig2() {
  const rows = compRows(19, 16), pred = { member_id: { eq: 3 }, ordered_at: { lo: "2025-04-01" } }, r = compositeScan(rows, ["member_id", "ordered_at"], pred);
  const W = 92, H = 40, x0 = 32, y0 = 50;
  let s = `<text x="${x0}" y="30" class="t-dim" style="font-size:12px">리프 항목: (member_id, ordered_at) 순서로 정렬</text>`;
  r.sorted.forEach((e, i) => {
    const x = x0 + (i % 8) * W, y = y0 + Math.floor(i / 8) * (H + 40), on = i >= r.lo && i < r.hi;
    s += `<rect x="${x}" y="${y}" width="${W - 6}" height="${H}" rx="5" class="${on ? "f-ok-soft s-acc" : "f-surface s-line"}"${on ? ' stroke-width="2"' : ""}/>`;
    s += `<text x="${x + (W - 6) / 2}" y="${y + 25}" text-anchor="middle" class="t-mono" style="font-size:12.5px${on ? ";font-weight:700" : ""}">${e.member_id} · ${e.ordered_at.slice(5)}</text>`;
  });
  const a = r.lo, b = r.hi - 1, rowOf = (i) => Math.floor(i / 8), xa = x0 + (a % 8) * W, xb = x0 + (b % 8) * W + W - 6, yb = y0 + rowOf(a) * (H + 40) + H + 14;
  if (rowOf(a) === rowOf(b)) s += `<line x1="${xa}" y1="${yb}" x2="${xb}" y2="${yb}" class="s-acc" stroke-width="2.5"/><text x="${(xa + xb) / 2}" y="${yb + 18}" text-anchor="middle" class="t-acc" style="font-size:12.5px;font-weight:700">member_id = 3 AND ordered_at ≥ 04-01: 연속 ${r.hi - r.lo}개</text>`;
  return { s, r, rows };
}
const F2 = fig2();
if (process.argv[2] === "--print") {
  console.log(F2.s); console.log(F2.r.lo, F2.r.hi);
  process.exit(0);
}
c.ok(c.html.includes(F2.s), "그림 11-2 SVG가 계산과 같다");
c.has("그림 11-4.", "그림 번호");

/* 장치와 스캔 비용 */
const hdd = devTimes("hdd"), ssd = devTimes("ssd");
c.near(hdd.seq, 0.082, 0.001, "HDD 순차 한 페이지"); c.near(ssd.seq, 0.0082, 0.0001, "SSD 순차 한 페이지");
has("8,192바이트 ÷ 100 MB/s ≈ 0.082 ms(HDD), 0.0082 ms(SSD)", "순차 페이지");
c.eq(Math.round(hdd.rand / hdd.seq), 122, "HDD 122배"); c.eq(Math.round(ssd.rand / ssd.seq), 12, "SSD 12배"); has("약 122배", "122배"); has("약 12배", "12배");
const O = { N: 24e6, rpp: 100 };
const ch = scanCost(Object.assign({ dev: "hdd", m: 20 }, O)), cs = scanCost(Object.assign({ dev: "ssd", m: 20 }, O));
c.eq(ch.P, 240000, "P"); has("P = 24,000,000 ÷ 100 = 240,000쪽", "P 본문"); c.near(240000 * 8192 / 1e9, 1.97, 0.005, "1.97 GB"); has("약 1.97 GB", "GB");
c.near(ch.full.ms / 1000, 19.7, 0.05, "HDD 전체"); c.near(cs.full.ms / 1000, 2.0, 0.05, "SSD 전체"); has("HDD에서 19.7초, SSD에서 2.0초", "전체 스캔 시간");
c.eq(ch.h, 3, "높이 3"); c.eq(DB.btreeHeight(24e6, 512, 512), 3, "DB.btreeHeight"); c.eq(8192 / 16, 512, "L = 512"); has("L = 8,192 ÷ 16 = 512개", "L");
c.near(ch.unclustered.ms, 230, 1e-9, "HDD 보조 230"); c.near(cs.unclustered.ms, 2.3, 1e-9, "SSD 보조 2.3"); has("(2 + 1 + 20) × 10 ms = 230 ms(HDD), SSD에서는 2.3 ms", "보조 20건");
c.near(ch.clustered.ms, 30, 1e-9, "HDD 클러스터 30"); c.near(cs.clustered.ms, 0.3, 1e-9, "SSD 클러스터 0.3"); has("3 × 10 ms = 30 ms(HDD), 0.3 ms(SSD)", "클러스터 20건");
c.ok(ch.unclustered.ms / ch.clustered.ms > 7 && ch.unclustered.ms / ch.clustered.ms < 8, "8배 가까이"); has("8배 가까이", "8배");
const bh = breakEven(Object.assign({ dev: "hdd" }, O)), bs = breakEven(Object.assign({ dev: "ssd" }, O));
c.eq(bh.m, 1960, "HDD 손익분기"); c.eq(bs.m, 19619, "SSD 손익분기");
has("HDD의 손익분기점은 1,960행(선택도 0.0082%), SSD는 19,619행(0.082%)", "손익분기 본문");
c.near(bh.sel * 100, 0.0082, 0.00005, "0.0082%"); c.near(bs.sel * 100, 0.082, 0.0005, "0.082%");
c.near(1 / (100 * hdd.rand / hdd.seq) * 100, 0.0082, 0.00005, "근사식 HDD"); has("s* ≈ 1 / (100 × 122) ≈ 0.0082%", "whatif 해설"); has("행 1,960개를 넘으면", "whatif 1960");
c.ok(Math.abs(bs.m / bh.m - 10) < 0.1, "10배 오른다"); has("손익분기점이 10배 오른다", "10배");
// 손익분기 이분 탐색 = 선형 탐색(작은 표)
for (const N of [500, 3000, 20000]) for (const dev of ["hdd", "ssd"]) for (const rpp of [10, 50, 100]) {
  const o = { N, rpp, dev }; let lin = -1; for (let m = 0; m <= N; m++) { const k = scanCost(Object.assign({ m }, o)); if (k.unclustered.ms <= k.full.ms) lin = m; else break; }
  c.eq(breakEven(o).m, lin, `breakEven = 선형 탐색 N=${N} ${dev} r=${rpp}`);
}
// 비용식 성질
for (const s of [1e-6, 1e-4, 0.01, 0.5, 1]) { const k = scanCost(Object.assign({ dev: "hdd", sel: s }, O)); c.ok(k.clustered.ms <= k.unclustered.ms + 1e-9, "클러스터 ≤ 보조"); c.ok(k.clustered.ms <= k.full.ms + k.h * 10, "클러스터 ≈ 전체 이하"); }
// 퀴즈 1
{ const q = scanCost({ N: 1e6, rpp: 50, dev: "ssd", m: 30000 }); c.eq(q.P, 20000, "퀴즈1 P"); c.near(q.full.ms, 164, 0.5, "퀴즈1 164 ms"); c.ok(q.unclustered.ms > 3000, "퀴즈1 3초 넘음"); c.near(1 / 50 * ssd.seq / 0.1 * 100, 0.16, 0.01, "퀴즈1 0.16%"); has("20,000쪽 × 0.0082 ms ≈ 164 ms", "퀴즈1 본문"); has("약 1/50 × 0.0082/0.1 ≈ 0.16%", "퀴즈1 손익"); }

/* 페이지에 흩어진 행: 예제 데이터로 다시 센다 */
{
  const db = DB.sample("big"), rows = db.tables.orders.rows, ids = (w) => DB.sql("SELECT order_id FROM orders WHERE " + w, db).rows.map((r) => r[0]);
  const t = (w, k) => touchedPages(ids(w), rows, k, 50);
  c.eq(rows.length, 5000, "주문 5,000건"); has("주문 5,000건을 한 페이지에 50행씩 100쪽", "본문");
  const a = t("member_id = 7", 0), b = t("member_id = 7", 1);
  c.eq([a.m, a.pages.length, b.pages.length], [14, 13, 2], "member_id = 7"); has("14행이 order_id 순서의 힙에서는 13쪽에 흩어지지만, member_id로 클러스터하면 2쪽", "member 7 본문");
  const r1 = t("order_id BETWEEN 100001 AND 100200", 0), r2 = t("order_id BETWEEN 100001 AND 100200", 1);
  c.ok(r1.pages.length === 4 && r2.pages.length > 50, "order_id 범위는 반대");
  const st = t("status = 'cancelled'", 0); c.eq([st.m, st.pages.length], [225, 94], "cancelled"); c.near(st.m / 5000 * 100, 4.5, 1e-9, "4.5%"); has("4.5%의 행인데 100쪽 중 94쪽", "cancelled 본문");
  c.near(expectedPages(100, 225), 89.6, 0.05, "기대 89.6"); has("P = 100, m = 225이면 89.6쪽", "기대 본문");
  // touchedPages = 직접 세기
  for (const w of ["member_id < 30", "status = 'paid'", "ordered_at < DATE '2024-03-01'"]) for (const k of [0, 1, 2]) {
    const I = new Set(ids(w)), sorted = rows.map((r, i) => [r, i]).sort((x, y) => (x[0][k] < y[0][k] ? -1 : x[0][k] > y[0][k] ? 1 : x[1] - y[1])), pg = new Set();
    sorted.forEach(([r], p) => { if (I.has(r[0])) pg.add(Math.floor(p / 50)); });
    c.eq(t(w, k).pages, [...pg].sort((x, y) => x - y), `touchedPages ${w} ${k}`);
  }
  // 기대값 = 몬테카를로
  const rng = DB.rng(3); let acc = 0; for (let k = 0; k < 400; k++) { const s = new Set(); for (let j = 0; j < 225; j++) s.add(Math.floor(rng() * 100)); acc += s.size; } c.near(acc / 400, expectedPages(100, 225), 0.6, "기대 D 몬테카를로");
}

/* 복합 인덱스: 전수 검사 */
{
  const COLS = ["member_id", "status", "ordered_at"], perms = [];
  const rec = (pre) => { if (pre.length) perms.push(pre); if (pre.length < 3) COLS.filter((x) => !pre.includes(x)).forEach((x) => rec(pre.concat(x))); }; rec([]);
  const PRED = [{ member_id: { eq: 3 }, ordered_at: { lo: "2025-04-01" } }, { ordered_at: { lo: "2025-04-01" } }, { status: { eq: "paid" }, ordered_at: { lo: "2025-02-01", hi: "2025-03-31" } }, { member_id: { eq: 3 }, status: { eq: "shipped" } }, { member_id: { lo: 2, hi: 3 }, status: { eq: "paid" } }, { member_id: { eq: 9 } }];
  for (let seed = 1; seed <= 8; seed++) { const rows = compRows(seed, 48); perms.forEach((cols) => PRED.forEach((pred) => {
    const r = compositeScan(rows, cols, pred), match = (e) => Object.keys(pred).every((k) => condOk(pred[k], e[k]));
    // 정렬은 사전식
    c.ok(r.sorted.every((e, i) => i === 0 || cols.map((k) => e[k]).join("|") >= cols.map((k) => r.sorted[i - 1][k]).join("|") || cols.some((k, j) => { const p = r.sorted[i - 1]; return cols.slice(0, j).every((q) => p[q] === e[q]) && e[k] > p[k]; })), "사전식 정렬");
    // 맞는 항목은 모두 구간 안, 구간은 접두사 조건으로 정한 최소 연속 구간
    c.ok(r.matched.every((i) => i >= r.lo && i < r.hi), "맞는 항목 ⊂ 구간");
    if (r.used.length) { const inP = r.sorted.map((e) => r.used.every((k) => condOk(pred[k], e[k]))); c.ok(inP.every((v, i) => v === (i >= r.lo && i < r.hi)), "접두사 조건 = 연속 구간"); }
    // 사용한 열: 정의대로
    const exp = []; for (const k of cols) { if (!pred[k]) break; exp.push(k); if (pred[k].eq === undefined) break; } c.eq(r.used, exp, "가장 왼쪽 접두사");
    c.eq(r.matched.length, rows.filter(match).length, "맞는 수");
  })); }
  // 본문 숫자(탐색기 기본 데이터)
  const rows = compRows(11, 48), p3 = { status: { eq: "paid" }, ordered_at: { lo: "2025-02-01", hi: "2025-03-31" } };
  c.eq(compositeScan(rows, ["status", "member_id", "ordered_at"], p3).used, ["status"], "whatif: status만");
  c.eq(compositeScan(rows, ["status", "ordered_at"], p3).used, ["status", "ordered_at"], "status, ordered_at");
  const p1 = { member_id: { eq: 3 }, ordered_at: { lo: "2025-04-01" } }, A = compositeScan(rows, ["member_id", "ordered_at"], p1), B = compositeScan(rows, ["ordered_at", "member_id"], p1);
  c.ok(A.scanned < B.scanned && A.scanned === A.matched.length, "열 순서 비교");
  const p4 = { member_id: { eq: 3 }, status: { eq: "shipped" } };
  c.eq(compositeScan(rows, ["member_id", "status"], p4).scanned, compositeScan(rows, ["status", "member_id"], p4).scanned, "등호만이면 순서 무관");
  const p5 = { member_id: { lo: 2, hi: 3 }, status: { eq: "paid" } };
  c.eq(compositeScan(rows, ["member_id", "status"], p5).used, ["member_id"], "범위에서 멈춤"); c.eq(compositeScan(rows, ["status", "member_id"], p5).used, ["status", "member_id"], "등호 먼저");
  c.eq(compositeScan(rows, ["member_id", "ordered_at"], { ordered_at: { lo: "2025-04-01" } }).used, [], "첫 열 조건 없음");
  c.has("48건", "48건"); c.eq(F2.r.scanned, F2.r.matched.length, "그림 11-2: 구간 = 맞는 항목");
}

/* 커버링 */
{
  const v = 0.9;
  c.near(coverCost("all", "m", 20, v, "ssd").ms, 2.3, 1e-9, "(member_id) 20건 2.3 ms");
  c.eq(coverCost("all", "m", 20, v, "ssd").idxPages, 3, "인덱스 3쪽"); has("인덱스 페이지는 3쪽인데 힙 페이지는 20쪽", "본문");
  c.near(coverCost("all", "mos", 20, v, "ssd").ms, 0.5, 1e-9, "INCLUDE 0.5 ms");
  c.near(coverCost("top", "mo", 20, v, "ssd").ms, 1.3, 1e-9, "top10 1.3");
  c.eq(coverCost("top", "mo", 5000, v, "ssd").read, 10, "m과 상관없이 10건"); c.eq(coverCost("top", "m", 5000, v, "ssd").read, 5000, "m건 전부");
  c.ok(coverCost("top", "m", 20, v, "ssd").sort && !coverCost("top", "mo", 20, v, "ssd").sort, "정렬 여부");
  c.eq(coverCost("all", "mos", 100, 0, "ssd").heapPages, coverCost("all", "mo", 100, 0, "ssd").heapPages, "가시성 0%면 이점 없음");
  c.eq([512, 341, 256], [8, 16, 24].map((k) => Math.floor(8192 / (k + 8))), "리프 용량");
  for (const q of ["all", "top"]) for (const m of [1, 10, 100, 1e4, 1e5]) for (const d of ["ssd", "hdd"]) { ["m", "mo", "mos", "none"].forEach((k) => c.ok(Number.isFinite(coverCost(q, k, m, 0.5, d).ms), "유한")); c.ok(coverCost(q, "mos", m, 0.5, d).ms <= coverCost(q, "mo", m, 0.5, d).ms + 0.1 * 1.0001 * 10, "INCLUDE ≤"); }
}

/* sargable 분석기 */
{
  const db = DB.sample("big"), types = Object.fromEntries(db.tables.members.columns.map((x) => [x.name, /CHAR|TEXT/i.test(x.type) ? "text" : /DATE/i.test(x.type) ? "date" : "num"]));
  const an = (w) => { const src = "SELECT COUNT(*) FROM members WHERE " + w, p = DB.sqlParse(src); return sargConjuncts(p.statements[0].q.body.where).map((e) => sargOne(e, types, src)); };
  const IDX = [{ name: "members_pkey", cols: ["member_id"] }, { name: "idx_members_email", cols: ["email"] }, { name: "idx_members_lower_email", cols: ["lower(email)"] }, { name: "idx_members_city_grade", cols: ["city", "grade"] }, { name: "idx_members_joined", cols: ["joined_at"] }];
  const okOf = (w) => an(w).map((x) => x.ok);
  c.eq(okOf("EXTRACT(YEAR FROM joined_at) = 2024"), [false], "EXTRACT 불가"); c.eq(okOf("lower(email) = 'a'"), [false], "lower 불가");
  c.eq(okOf("name LIKE '%연'"), [false], "앞 % 불가"); c.eq(okOf("name LIKE '김%'"), [true], "접두사 LIKE 가능"); c.eq(okOf("phone = 01012345678"), [false], "형변환 불가");
  c.eq(okOf("member_id + 1 = 8"), [false], "계산 불가"); c.eq(okOf("CAST(member_id AS text) = '7'"), [false], "CAST 불가"); c.eq(okOf("city <> '서울'"), [false], "<> 불가");
  c.eq(okOf("city = '서울' OR grade = '골드'"), [false], "OR 불가"); c.eq(okOf("8 > member_id"), [true], "상수가 왼쪽"); c.eq(okOf("city IN ('서울', '부산') AND joined_at BETWEEN DATE '2024-01-01' AND DATE '2024-02-01'"), [true, true], "IN, BETWEEN");
  c.eq(an("phone = 01012345678")[0].fix, "phone = '01012345678'", "원문 숫자 그대로 따옴표"); c.eq(an("member_id + 1 = 8")[0].fix, "member_id = 7", "계산 옮기기");
  const ex = an("EXTRACT(YEAR FROM joined_at) = 2024")[0]; c.eq(ex.fix, "joined_at >= DATE '2024-01-01' AND joined_at < DATE '2025-01-01'", "연도 고치기");
  // 고친 조건과 원래 조건의 결과가 같다
  for (const [w, f] of [["EXTRACT(YEAR FROM joined_at) = 2024", ex.fix], ["member_id + 1 = 8", "member_id = 7"]]) c.eq(DB.sql("SELECT COUNT(*) FROM members WHERE " + w, db).rows, DB.sql("SELECT COUNT(*) FROM members WHERE " + f, db).rows, "고쳐도 같은 결과");
  c.eq(DB.sql("SELECT COUNT(*) FROM members WHERE " + ex.fix, db).rows[0][0], 363, "363행"); has("맞는 행 수(363행)", "363 본문");
  c.ok(!DB.sql("SELECT COUNT(*) FROM members WHERE phone = 01012345678", db).ok, "엔진도 오류"); has("이 책의 SQL 엔진도 PostgreSQL처럼 오류를 낸다", "본문");
  const plan = (w) => sargPlan(an(w), IDX).filter((p) => p.used.length).map((p) => p.name + ":" + p.used.map((u) => u.key).join(","));
  c.eq(plan("grade = '골드'"), [], "grade만 → 못 씀"); c.eq(plan("city = '서울' AND grade = '골드'"), ["idx_members_city_grade:city,grade"], "city, grade");
  c.eq(plan("lower(email) = 'm7@example.com'"), ["idx_members_lower_email:lower(email)"], "표현식 인덱스");
  c.eq(plan("joined_at >= DATE '2024-01-01' AND joined_at < DATE '2025-01-01'"), ["idx_members_joined:joined_at"], "고친 뒤 joined_at");
}

/* 쓰기 비용 */
{
  for (const fr of [50, 200, 1000]) for (const k of [1, 2, 4, 8]) { const s = writeSim(k, 1, fr, 1500, 500, 7), th = writeTheory(k, 1, fr, 500); c.ok(Math.abs(s.readsPer - th) < 0.12, `writeSim ≈ 이론 fr=${fr} k=${k} (${s.readsPer} vs ${th})`); }
  const s0 = writeSim(0, 3, 50, 1500, 500, 7); c.ok(s0.readsPer < 0.01, "늘 커지는 키는 읽기가 거의 없다");
  const a1 = writeSim(1, 1, 200, 1500, 500, 7), a4 = writeSim(4, 1, 200, 1500, 500, 7);
  c.ok(a4.readsPer > 4 * a1.readsPer, "4개면 4배보다 더"); c.near(a1.readsPer, 0.6, 0.05, "약 0.6번"); c.near(a4.readsPer, 3.6, 0.06, "약 3.6번");
  has("삽입당 읽기가 약 0.6번", "whatif 0.6"); has("약 3.6번이 된다", "whatif 3.6"); c.ok(1 - 200 / 2000 >= 0.9 - 1e-9, "적중률 10%"); has("10% 아래", "10%");
  c.eq(24e6 / 512, 46875, "리프 46,875"); c.eq(46875 * 8192, 384e6, "384 MB"); has("리프만 46,875쪽, 약 384 MB", "인덱스 크기");
  // writeSim = 독립 구현(정의대로 짠 LRU)
  const lru = (refs, F) => { const m = new Map(); let miss = 0, wr = 0; refs.forEach((r) => { if (m.has(r.p)) { m.delete(r.p); m.set(r.p, true); } else { miss++; if (m.size >= F) { const k = m.keys().next().value; m.delete(k); wr++; } m.set(r.p, true); } }); return { miss, wr }; };
  { const r = DB.rng(7), refs = []; for (let i = 0; i < 3000; i++) { refs.push({ p: "h" + Math.floor(i / 100) }); refs.push({ p: "s0:" + Math.floor(i / 200) }); for (let j = 0; j < 3; j++) refs.push({ p: "r" + j + ":" + Math.floor(r() * 500) }); }
    const warm = refs.slice(0, 1500 * 5), A = lru(warm, 300), B = lru(refs, 300), s = writeSim(3, 1, 300, 1500, 500, 7);
    c.eq(s.misses, B.miss - A.miss, "writeSim 적중 실패 = 직접 짠 LRU"); c.eq(s.writes, B.wr - A.wr, "writeSim 쓰기 = 직접 짠 LRU"); }
}

/* 직접 해보기 */
{
  const st = pickStats();
  // queryCost: 범위·필터를 정의대로
  const q1 = { conds: { member_id: { eq: 1 } }, select: ["*"], freq: 1 };
  c.near(queryCost(q1, { cols: ["member_id"] }, st).ms, 2.3, 1e-9, "회원 20건 2.3 ms = 본문");
  c.eq(queryCost(q1, { cols: ["status", "member_id"] }, st).plan, "full", "첫 열 조건 없음 → 전체 스캔");
  for (let seed = 1; seed <= 70; seed++) {
    const p = pickProblem(seed);
    c.eq(p.best.length, 1, `문제 ${seed}: 정답 하나`);
    const tot = p.costs.map((x) => x.total).sort((a, b) => a - b); c.ok(tot[1] > tot[0] * 1.05, `문제 ${seed}: 2등과 5% 넘게 차이`);
    p.cands.forEach((ix, i) => { const j = judgePick(p, i); c.eq(j.ok, i === p.best[0], "judgePick 정답 판정"); c.ok(j.why.length > 12 && !/NaN|undefined|Infinity/.test(j.why), "judgePick 이유"); });
    // 정답의 하루 비용 = 후보마다 workloadCost를 정의대로 다시 더한 값의 최솟값
    const again = p.cands.map((ix) => p.qs.reduce((a, q) => a + queryCost(q, ix, st).ms * q.freq, 0) + (ix ? 30000 * 0.2 : 0));
    c.eq(again.indexOf(Math.min(...again)), p.best[0], "정답 = 다시 더한 최솟값");
  }
  const names = new Set(); for (let s = 1; s <= 7; s++) { const p = pickProblem(s); names.add(idxLabel(p.cands[p.best[0]])); }
  c.eq([...names].sort(), ["(member_id, ordered_at)", "(member_id, ordered_at) INCLUDE (status)", "(member_id, status)", "(ordered_at, member_id)", "(status, ordered_at)", "새 인덱스 없음"].sort(), "일곱 문제의 정답");
}
c.done();
