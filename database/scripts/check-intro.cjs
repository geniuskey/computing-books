/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 1장 데이터베이스란 무엇인가: 본문 숫자, 그림 1-4(책 지도), 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node database/scripts/check-intro.cjs --print   그림 1-4 SVG를 출력한다 */
const fs = require("node:fs");
const path = require("node:path");
const { DB, check } = require("./lib/chapter.cjs");

const common = fs.readFileSync(path.join(__dirname, "../js/common.js"), "utf8");
const CH = new Function(`return ${common.match(/const CHAPTERS = (\[[\s\S]*?\n  \]);/)[1]}`)().filter((c) => c.slug !== "glossary");

// 그림 1-4: CHAPTERS의 부와 장 제목으로 만든 책 지도
function fig4() {
  const parts = [];
  CH.forEach((c) => { let p = parts.find((x) => x.name === c.part); if (!p) parts.push((p = { name: c.part, chs: [] })); p.chs.push(c); });
  const cw = (s) => [...s].reduce((t, ch) => t + (/[ㄱ-힣]/.test(ch) ? 12 : 7), 0);
  const rowH = 40, x0 = 150, W = 900;
  let s = "", y = 14, maxX = 0;
  parts.forEach((p, i) => {
    let x = x0;
    const rows = [[]];
    const nw = (c) => String(+c.num).length * 7.5;
    p.chs.forEach((c) => { const w = Math.round(cw(c.title) + nw(c) + 32); if (x + w > W - 8) { rows.push([]); x = x0; } rows[rows.length - 1].push([c, x, w]); x += w + 8; });
    const h = rows.length * rowH - 8;
    s += `<rect x="6" y="${y}" width="${W - 12}" height="${h + 8}" rx="8" class="${i % 2 ? "f-surface" : "f-elev"} s-line"/>`;
    s += `<text x="16" y="${y + 4 + h / 2 + 5}" class="t" style="font-size:13px;font-weight:700">${p.name}</text>`;
    rows.forEach((row, r) => row.forEach(([c, cx, w]) => {
      const cy = y + 8 + r * rowH;
      s += `<rect x="${cx}" y="${cy}" width="${w}" height="26" rx="13" class="f-acc-soft s-acc"/>`;
      s += `<text x="${cx + 14}" y="${cy + 18}" class="t-acc t-mono" style="font-size:12px;font-weight:700">${+c.num}</text>`;
      s += `<text x="${cx + Math.round(nw(c)) + 20}" y="${cy + 18}" class="t" style="font-size:12px">${c.title}</text>`;
      maxX = Math.max(maxX, cx + w);
    }));
    y += h + 16;
  });
  const H = y;
  return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 ${W} ${H}" style="min-width:640px" role="img" aria-label="이 책 23개 장을 일곱 부분으로 묶은 지도. 관계형 모델과 SQL, 데이터베이스 설계, 저장과 인덱스, 쿼리 처리, 트랜잭션, 분산 데이터베이스, 현대의 데이터베이스">${s}</svg></div>`, parts, maxX };
}

if (process.argv[2] === "--print") { console.log(fig4().s); process.exit(0); }

const c = check("intro");
const F4 = fig4();
c.ok(c.html.includes(F4.s), "그림 1-4 SVG가 CHAPTERS와 같다");
c.ok(F4.maxX <= 892, "그림 1-4 칩이 그림 안에 들어간다");
c.eq(F4.parts.length, 7, "부는 일곱 개");
c.has("이 책은 일곱 부분으로 나뉜다", "부 개수");
// 그림 1-4 설명의 장 범위
const range = (p) => `${+p.chs[0].num}~${+p.chs[p.chs.length - 1].num}장`;
F4.parts.forEach((p) => c.has(range(p), "그림 1-4 설명 " + p.name));
c.has("그림 1-4.", "그림 번호");

/* 본문의 SQL 예제 */
const db = DB.sample();
const q = (s, d = db) => { const r = DB.sql(s, d); c.ok(r.ok, "SQL 실행: " + s + (r.error ? " " + r.error : "")); return r; };
const one = (s, d) => q(s, d).rows[0][0];
const n = (t) => one(`SELECT COUNT(*) FROM ${t}`);
c.has(`회원 ${n("members")}명, 도서 ${n("books")}권, 주문 ${n("orders")}건)`, "책다락 미니 크기");
c.has(`회원 ${n("members")}명, 도서 ${n("books")}권, 주문 ${n("orders")}건, 주문 상품 ${n("order_items")}행`, "책다락 미니 크기 2");
const gold = q("SELECT m.member_id, COUNT(*) AS orders FROM members m JOIN orders o ON o.member_id = m.member_id WHERE m.city = '서울' AND m.grade = '골드' GROUP BY m.member_id");
c.eq(gold.rows, [[1, 6]], "서울 골드 회원의 주문 수");
c.has("답은 한 행, 회원 1번 김하늘의 주문 6건이다", "본문 답");
c.ok(c.html.includes("m.city = <span class=\"s\">'서울'</span> <span class=\"k\">AND</span> m.grade = <span class=\"s\">'골드'</span>"), "본문 SQL이 검사한 질의와 같다");
c.eq(one("SELECT name FROM members WHERE member_id = 1"), "김하늘", "회원 1 이름");
// 파이썬 프로그램과 같은 결과(독립 계산: 행 배열로 직접 센다)
{
  const mem = db.tables.members, ord = db.tables.orders, ci = (t, col) => t.columns.findIndex((x) => x.name === col);
  const ids = new Set(mem.rows.filter((r) => r[ci(mem, "city")] === "서울" && r[ci(mem, "grade")] === "골드").map((r) => r[0]));
  const cnt = {}; ord.rows.forEach((r) => { const m = r[ci(ord, "member_id")]; if (ids.has(m)) cnt[m] = (cnt[m] || 0) + 1; });
  c.eq(cnt, { 1: 6 }, "파이썬식 계산 = SQL");
}

/* 중복 시트 */
const sheetRows = c.fn("sheetRows"), sheetStats = c.fn("sheetStats");
{
  const rows = sheetRows(DB.sample()), st = sheetStats(rows, "부산");
  c.eq(st.cells, n("orders"), "시트 칸 수 = 주문 수"); c.has(`도시 칸이 주문 수만큼 ${st.cells}개`, "시트 칸 32");
  c.has(`회원 수만큼 ${n("members")}개`, "회원 표 칸 12");
  c.eq(st.split.length, 0, "처음에는 갈라진 회원이 없다");
  const m2 = rows.filter((r) => r[1] === 2).map((r) => r[0]);
  c.has(`주문이 ${m2.length}건(${m2.join(", ")})`, "회원 2의 주문");
  c.eq(one("SELECT city FROM members WHERE member_id = 2"), "부산", "회원 2는 부산");
  c.eq(st.inCity, one("SELECT COUNT(*) FROM members WHERE city = '부산'"), "부산 회원 수");
  // 최근 줄만 고치기: 독립 계산(SQL로 시트를 표로 만들어 고치고 센다)
  const mine = rows.filter((r) => r[1] === 2); mine[mine.length - 1][3] = "서울";
  const st2 = sheetStats(rows, "부산");
  const d2 = DB.sample();
  q("CREATE TABLE sheet AS SELECT o.order_id, o.member_id, m.name, m.city FROM orders o JOIN members m ON o.member_id = m.member_id", d2);
  q("UPDATE sheet SET city = '서울' WHERE order_id = (SELECT MAX(order_id) FROM sheet WHERE member_id = 2)", d2);
  c.eq(st2.split.length, one("SELECT COUNT(*) FROM (SELECT member_id FROM sheet GROUP BY member_id HAVING COUNT(DISTINCT city) > 1) t", d2), "갈라진 회원 수 = SQL");
  c.eq(st2.inCity, one("SELECT COUNT(DISTINCT member_id) FROM sheet WHERE city = '부산'", d2), "시트로 센 부산 회원 = SQL");
  c.eq(st2.inCity, 3, "본문: 그대로 3명"); c.has("부산 회원 수(부산 줄이 하나라도 있는 회원)는 그대로 3명", "본문 3명");
  c.eq(st2.citiesOf(2).sort(), ["부산", "서울"].sort(), "회원 2 도시 두 가지");
  // 무작위로 칸을 바꿔도 SQL과 같다
  for (let seed = 1; seed <= 20; seed++) {
    const r = DB.rng(seed), rs = sheetRows(DB.sample()), d3 = DB.sample(), C = ["서울", "부산", "대전", "광주", "인천", "대구"];
    q("CREATE TABLE sheet AS SELECT o.order_id, o.member_id, m.name, m.city FROM orders o JOIN members m ON o.member_id = m.member_id", d3);
    for (let k = 0; k < 5; k++) { const i = r.int(rs.length), city = C[r.int(C.length)]; rs[i][3] = city; q(`UPDATE sheet SET city = '${city}' WHERE order_id = ${rs[i][0]}`, d3); }
    const s = sheetStats(rs, "대전");
    c.eq(s.split.length, one("SELECT COUNT(*) FROM (SELECT member_id FROM sheet GROUP BY member_id HAVING COUNT(DISTINCT city) > 1) t", d3), "sheetStats 갈라짐 = SQL");
    c.eq(s.inCity, one("SELECT COUNT(DISTINCT member_id) FROM sheet WHERE city = '대전'", d3), "sheetStats 도시 회원 = SQL");
  }
}

/* 두 직원: lostUpdate를 구간 겹침 규칙과 비교 */
const lostUpdate = c.fn("lostUpdate", ["fileRows", "staffJobs"]);
{
  c.eq(DB.sql("SELECT price, s.qty FROM books b JOIN stock s ON s.book_id = b.book_id AND s.warehouse_id = 1 WHERE b.book_id = 7", db).rows[0], [15000, 10], "책 7 가격·재고");
  c.has("7,별을 건너는 기차,15000,10", "CSV 한 줄");
  c.eq(one("SELECT price FROM books WHERE book_id = 3"), 32000, "책 3 가격");
  const inter = lostUpdate("ABAABB", "file", "same");
  c.eq(inter.final.find((r) => r[0] === 7)[3], 15, "엇갈림: 15권"); c.eq(inter.lost, ["A"], "엇갈림: A의 수정을 잃는다");
  c.eq(inter.expected.find((r) => r[0] === 7)[3], 13, "기대 13권");
  c.has("둘 다 끝나면 13권이어야 한다", "본문 13"); c.has("10 + 5 = 15로", "본문 15");
  c.eq(lostUpdate("AAABBB", "file", "same").lost, [], "차례로는 잃지 않는다");
  c.eq(lostUpdate("ABAABB", "file", "other").lost, ["A"], "다른 책이어도 파일은 잃는다");
  c.eq(lostUpdate("AB", "atomic", "same").final.find((r) => r[0] === 7)[3], 13, "한 문장 UPDATE는 13");
  // 모든 엇갈림(3+3 → 20가지)
  const perms = (a, b) => (a === 0 ? ["B".repeat(b)] : b === 0 ? ["A".repeat(a)] : perms(a - 1, b).map((s) => "A" + s).concat(perms(a, b - 1).map((s) => "B" + s)));
  const all = perms(3, 3);
  c.eq(all.length, 20, "엇갈림 20가지");
  all.forEach((o) => {
    const iA = [o.indexOf("A"), o.lastIndexOf("A")], iB = [o.indexOf("B"), o.lastIndexOf("B")], overlap = iA[0] < iB[1] && iB[0] < iA[1];
    const firstSaver = iA[1] < iB[1] ? "A" : "B";
    ["same", "other"].forEach((job) => {
      const f = lostUpdate(o, "file", job);
      c.ok(f.done, "끝까지 실행");
      c.eq(f.lost, overlap ? [firstSaver] : [], `파일: 구간이 겹치면 먼저 저장한 쪽을 잃는다 ${o} ${job}`);
      const m = lostUpdate(o, "rmw", job);
      c.eq(m.lost, overlap && job === "same" ? [firstSaver] : [], `읽고 쓰기: 같은 행에서만 잃는다 ${o} ${job}`);
    });
  });
  ["AB", "BA", "AAB", "BBBA"].forEach((o) => ["same", "other"].forEach((job) => c.eq(lostUpdate(o, "atomic", job).lost, [], "한 문장 UPDATE는 잃지 않는다")));
  c.eq(lostUpdate("AXB", "atomic", "same").states.length, 3, "모르는 글자는 건너뛴다");
  c.ok(!lostUpdate("A", "file", "same").done, "덜 끝나면 done=false");
}

/* 장애 */
const crashRun = c.fn("crashRun", ["crashWrites"]);
{
  const init7 = 10, init3 = one("SELECT qty FROM stock WHERE book_id = 3 AND warehouse_id = 1");
  c.eq(init3, 7, "책 3 이천 재고");
  const expectFile = [0, 1, 1, 2, 1, 0, 0];
  for (let k = 0; k <= 6; k++) {
    const f = crashRun(k, "file"), t = crashRun(k, "txn");
    c.eq(f.problems.length, expectFile[k], `한 줄씩 쓰기 k=${k} 문제 수`);
    c.eq(t.problems.length, 0, `트랜잭션 k=${k}는 늘 앞뒤가 맞는다`);
    c.eq(t.orders, k === 6 ? 1 : 0, `트랜잭션 k=${k} 주문 133`);
    c.eq(f.orders, k >= 1 ? 1 : 0, "파일 주문 133");
    c.eq(f.items, Math.max(0, Math.min(k, 3) - 1), "파일 주문 상품 수");
    const q7 = f.stock.find((r) => r[0] === 7)[1], q3 = f.stock.find((r) => r[0] === 3)[1];
    c.eq([q7, q3], [k >= 4 ? init7 - 2 : init7, k >= 5 ? init3 - 1 : init3], "파일 재고");
  }
  c.has("쓰기는 다섯 번이다", "쓰기 다섯 번");
}

/* 데이터 독립성: 판정 표를 손으로 정한 기대와 비교, 그리고 SQL을 직접 돌려 다시 확인 */
const DEPS = ["ixChanges", "ixApps", "applyChange", "runApp"];
const indepOutcome = c.fn("indepOutcome", DEPS), judgeIndep = c.fn("judgeIndep", DEPS.concat(["indepOutcome"]));
const IXC = c.fn("ixChanges")(), IXA = c.fn("ixApps")();
{
  const io = { indepOutcome, judgeIndep };
  const E = {   // 손으로 정한 기대: ship, mail, admin, first, csv
    idx: "same same same same same", reorder: "same same same diff same", addcol: "same same diff same same",
    colorder: "same same diff same diff", splitview: "same same same same same", split: "same error diff same diff",
  };
  Object.entries(E).forEach(([ch, s]) => s.split(" ").forEach((v, i) => {
    const o = io.indepOutcome(ch, IXA[i].id);
    c.eq(o.verdict, v, `독립성 ${ch} × ${IXA[i].id}`);
    // 판정 함수: 정답만 ok, 이유는 한 문장 이상
    ["same", "diff", "error"].forEach((a) => { const j = io.judgeIndep(ch, IXA[i].id, a); c.eq(j.ok, a === v, "judgeIndep 채점"); c.ok(j.why.length > 8, "judgeIndep 이유"); });
  }));
  // 독립 확인: 열 순서 바꾸기 뒤 5번째 칸은 email
  const d = DB.sample(); q(IXC.colorder.sql, d);
  c.eq(q("SELECT * FROM members ORDER BY member_id", d).columns[4], "email", "열 순서 바꾼 뒤 다섯 번째 칸");
  c.eq(q("SELECT * FROM members ORDER BY member_id").columns[4], "city", "원래 다섯 번째 칸은 도시");
  c.has("다섯 번째 칸이 이제 이메일", "whatif 해설");
  c.has("다섯 번째 칸이 도시라는 것을", "본문");
  const g = q("SELECT name, city FROM members WHERE grade = '골드' ORDER BY member_id");
  c.eq(g.rowCount, 3, "골드 회원 3명");
}

/* 선언적 질의 */
{
  const s = "SELECT m.name, COUNT(*) AS orders FROM members m JOIN orders o ON o.member_id = m.member_id WHERE m.city = '서울' GROUP BY m.name ORDER BY orders DESC, m.name";
  const r = q(s);
  c.eq(r.stats.joinPairs, 15, "해시 조인 비교 15쌍"); c.eq(r.stats.nlPairs, 160, "중첩 루프 160쌍");
  c.eq(one("SELECT COUNT(*) FROM members WHERE city = '서울'"), 5, "서울 회원 5명");
  c.eq(r.stats.nlPairs, 5 * n("orders"), "160 = 5 × 32");
  c.has("서울 회원 5명만 먼저 걸러 주문 32건과 해시 조인으로", "본문");
  c.has("실제로 비교한 쌍은 15쌍이고, 모든 쌍을 비교하는 중첩 루프였다면 160쌍", "본문 15·160");
  const plan = DB.planText(DB.explain(s, db));
  c.ok(/해시 조인/.test(plan), "계획에 해시 조인");
  // 프리셋 SQL이 모두 돈다
  const PRE = new Function(`return ${c.html.match(/const PRE = (\[[\s\S]*?\n    \]);/)[1]}`)();
  PRE.forEach((p) => { const x = q(p); c.ok(x.rowCount > 0, "프리셋 결과가 있다"); });
  c.ok(c.html.includes(PRE[0].replace(/\n/g, "\n").split("\n")[0]), "textarea 기본값 = 프리셋 0");
  c.eq(q(PRE[2]).rows.map((x) => x[0]), DB.sampleCases.membersWithoutOrders, "주문 없는 회원");
}

/* 책다락 기준 숫자와 시간 어림 */
{
  ["1,200,000명", "300,000종", "150,000명", "6,000곳", "24,000,000건", "48,000,000행", "5,000,000건", "약 30,000건", "40건 / 2,500건", "3곳"].forEach((x) => c.has(x, "기준 숫자"));
  const bytes = 24e6 * 100, sec = bytes / 1e9;
  c.near(bytes / 1e9, 2.4, 1e-9, "2.4 GB"); c.near(sec, 2.4, 1e-9, "2.4초");
  c.has("2.4 GB이고, 순차 읽기 1 GB/s를 가정한 SSD에서도 한 번에 2.4초", "본문 시간 어림");
}

/* 스키마 시뮬레이터의 문장들 */
{
  const d = DB.sample();
  c.ok(!DB.sql("DELETE FROM members WHERE member_id = 1", d).ok, "회원 1은 지울 수 없다(RESTRICT)");
  c.ok(!DB.sql("INSERT INTO members (member_id, name, city, joined_at, grade) VALUES (99, '규칙위반', '서울', '2025-07-01', '플래티넘')", d).ok, "CHECK 위반");
  c.ok(!DB.sql("INSERT INTO books (book_id, title, publisher_id, category_id, price) VALUES (99, '음수 가격', 1, 5, -5000)", d).ok, "가격 CHECK");
  c.ok(!DB.sql("INSERT INTO orders VALUES (299, 1, NULL, 'paid')", d).ok, "NOT NULL");
  c.ok(DB.sql("INSERT INTO orders VALUES (201, 10, '2025-07-01', 'paid')", d).ok, "주문 넣기");
  c.ok(DB.sql("DELETE FROM orders WHERE order_id = 101", d).ok, "주문 101 지우기(CASCADE)");
  c.ok(DB.sql("DELETE FROM books WHERE book_id = 1", d).ok === false, "책 1은 주문 상품이 참조");
  q("ALTER TABLE members ADD COLUMN memo1 TEXT", d);
  c.eq(one("SELECT COUNT(*) FROM members WHERE memo1 IS NULL", d), n("members"), "새 열은 NULL");
  const ddl = DB.ddl(DB.sample(), "members");
  ["member_id INTEGER PRIMARY KEY", "email VARCHAR(50) UNIQUE", "CHECK (grade IN ('일반', '실버', '골드'))"].forEach((x) => c.ok(ddl.includes(x), "DDL " + x));
}
c.done();
